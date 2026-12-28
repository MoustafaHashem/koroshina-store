import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { formatEGP, isValidEgyptPhone, normalizeEgyptPhone } from "@/lib/format";
import { uploadAuthenticatedReceipt } from "@/server/media/cloudinary";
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

    if (!settings?.classesPageVisible || !course || !course.isOpen) {
      return NextResponse.json(
        { error: "الحجز غير متاح حالياً." },
        { status: 403 }
      );
    }

    const uploaded = await uploadAuthenticatedReceipt(
      parsed.data.receiptDataUrl,
      "classes"
    );

    const latest = await prisma.courseRegistration.findFirst({
      orderBy: { seq: "desc" },
      select: { seq: true, registrationNumber: true },
    });
    const parsedLast = latest?.registrationNumber
      ? parseInt(latest.registrationNumber.replace(/\D/g, ""), 10) || 1000
      : 1000;
    const nextNum = Math.max(1001 + (latest?.seq ?? 0), parsedLast + 1);
    const registrationNumber = `CLS-${nextNum}`;

    const created = await prisma.courseRegistration.create({
      data: {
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

    await notifyNewCourseRegistration({
      registrationNumber: created.registrationNumber,
      name: created.name,
      phone: created.phone,
      preferredStart: created.preferredStart,
      depositEgp: formatEGP(created.depositSnapshot),
    });

    return NextResponse.json({
      ok: true,
      registration: {
        ...created,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Course registration error:", err);
    return NextResponse.json(
      { error: "حدث خطأ أثناء تسجيل الحجز." },
      { status: 500 }
    );
  }
}
