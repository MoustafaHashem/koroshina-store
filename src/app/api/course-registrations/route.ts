import { after, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { formatEGP, isValidEgyptPhone, normalizeEgyptPhone } from "@/lib/format";
import {
  deleteCloudinaryAsset,
  uploadAuthenticatedReceipt,
} from "@/server/media/cloudinary";
import { notifyNewCourseRegistration } from "@/server/notify/telegram";
import { checkRateLimit, getClientIpHash } from "@/server/security/rate-limit";

const regSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().min(10).max(20),
  preferredStart: z.string().min(2).max(100),
  notes: z.string().max(400).optional(),
  paymentChannel: z.enum(["INSTAPAY", "WALLET"]),
  receiptDataUrl: z.string().min(20),
});

export async function POST(req: Request) {
  let uploadedPublicId: string | null = null;
  try {
    const ipHash = await getClientIpHash();
    const rl = await checkRateLimit(`course:${ipHash}`, 3, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "تم إرسال عدة طلبات حجز مؤخراً. يرجى الانتظار قليلاً." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = regSchema.safeParse(body);
    if (!parsed.success || !isValidEgyptPhone(parsed.data.phone)) {
      return NextResponse.json(
        { error: "يرجى التأكد من الاسم ورقم الواتساب وإيصال العربون." },
        { status: 400 }
      );
    }

    const [settings, course] = await Promise.all([
      prisma.storeSetting.findUnique({ where: { id: 1 } }),
      prisma.course.findUnique({ where: { id: "koroshina-classes" } }),
    ]);

    if (settings?.storePaused) {
      return NextResponse.json(
        { error: settings.pauseMessage || "استقبال الحجوزات متوقف مؤقتاً." },
        { status: 403 }
      );
    }

    if (!settings?.classesPageVisible || !course || !course.isOpen) {
      return NextResponse.json(
        { error: "الحجز غير متاح حالياً." },
        { status: 403 }
      );
    }

    if (course.seatsBooked >= course.seatsTotal) {
      return NextResponse.json(
        { error: "عذراً، اكتمل عدد الأماكن المتاحة لهذه المجموعة." },
        { status: 409 }
      );
    }

    const maxBytes = (settings.receiptMaxMB ?? 5) * 1024 * 1024;
    let uploaded: { publicId: string; format: string };
    try {
      uploaded = await uploadAuthenticatedReceipt(
        parsed.data.receiptDataUrl,
        "classes",
        maxBytes
      );
      uploadedPublicId = uploaded.publicId;
    } catch (uploadErr) {
      return NextResponse.json(
        {
          error:
            uploadErr instanceof Error
              ? uploadErr.message
              : "صيغة ملف الإيصال غير صالحة.",
        },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      // Atomic seat reservation check
      const seatUpdate = await tx.$executeRaw`
        UPDATE "Course"
        SET "seatsBooked" = "seatsBooked" + 1
        WHERE "id" = ${course.id} AND "seatsBooked" < "seatsTotal"
      `;
      if (seatUpdate === 0) {
        throw new Error("SEATS_FULL");
      }

      // Concurrency-safe sequence number CLS-1001+
      const seqRows = await tx.$queryRaw<Array<{ nextval: bigint }>>`
        SELECT nextval(pg_get_serial_sequence('"CourseRegistration"', 'seq')) AS nextval
      `;
      const seq = Number(seqRows[0]?.nextval ?? 1001);
      const registrationNumber = `CLS-${seq}`;

      return tx.courseRegistration.create({
        data: {
          seq,
          registrationNumber,
          courseId: course.id,
          name: parsed.data.name.trim(),
          phone: normalizeEgyptPhone(parsed.data.phone),
          preferredStart: parsed.data.preferredStart,
          notes: parsed.data.notes?.trim() || undefined,
          paymentChannel: parsed.data.paymentChannel,
          receiptPublicId: uploaded.publicId,
          receiptFormat: uploaded.format,
          priceSnapshot: course.price,
          depositSnapshot: course.depositAmount,
          status: "PENDING_DEPOSIT_REVIEW",
        },
      });
    });

    const sendCourseAlert = () =>
      notifyNewCourseRegistration({
        registrationNumber: created.registrationNumber,
        name: created.name,
        phone: created.phone,
        preferredStart: created.preferredStart,
        depositEgp: formatEGP(created.depositSnapshot),
      }).catch((e) => console.error("Telegram course alert failed:", e));

    try {
      after(sendCourseAlert);
    } catch {
      void sendCourseAlert();
    }

    return NextResponse.json({
      ok: true,
      registration: {
        id: created.id,
        registrationNumber: created.registrationNumber,
        name: created.name,
        phone: created.phone,
        preferredStart: created.preferredStart,
        paymentChannel: created.paymentChannel,
        priceSnapshot: created.priceSnapshot,
        depositSnapshot: created.depositSnapshot,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (err) {
    if (uploadedPublicId) {
      void deleteCloudinaryAsset(uploadedPublicId, "authenticated").catch(
        () => {}
      );
    }
    if (err instanceof Error && err.message === "SEATS_FULL") {
      return NextResponse.json(
        { error: "عذراً، اكتمل عدد الأماكن المتاحة لهذه المجموعة." },
        { status: 409 }
      );
    }
    console.error("Course registration error:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء تسجيل الحجز." },
      { status: 500 }
    );
  }
}
