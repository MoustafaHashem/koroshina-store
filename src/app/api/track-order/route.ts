import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { checkRateLimit, getClientIpHash } from "@/server/security/rate-limit";
import { normalizeEgyptPhone } from "@/lib/format";

const trackSchema = z.object({
  orderNumber: z.string().min(3).max(30),
  phone: z.string().min(8).max(20),
});

export async function POST(req: Request) {
  try {
    const ipHash = await getClientIpHash();
    const ipRl = await checkRateLimit(`track:ip:${ipHash}`, 5, 10 * 60 * 1000);
    if (!ipRl.allowed) {
      return NextResponse.json(
        {
          error:
            "تم تجاوز عدد محاولات البحث المسموح بها. يرجى الانتظار ١٠ دقائق.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = trackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "يرجى إدخال رقم الطلب ورقم الموبايل بشكل صحيح." },
        { status: 400 }
      );
    }

    const orderNumber = parsed.data.orderNumber.trim().toUpperCase();
    const orderRl = await checkRateLimit(
      `track:ord:${orderNumber}`,
      5,
      10 * 60 * 1000
    );
    if (!orderRl.allowed) {
      return NextResponse.json(
        {
          error:
            "تم تجاوز عدد محاولات البحث لهذا الطلب. يرجى الانتظار ١٠ دقائق.",
        },
        { status: 429 }
      );
    }

    const phone = normalizeEgyptPhone(parsed.data.phone);

    const order = await prisma.order.findFirst({
      where: {
        orderNumber: { equals: orderNumber, mode: "insensitive" },
        phone,
      },
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        governorate: true,
        remainderCOD: true,
        status: true,
        trackingNumber: true,
        createdAt: true,
        history: {
          orderBy: { createdAt: "asc" },
          select: { id: true, toStatus: true, createdAt: true },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        {
          error:
            "لا يوجد طلب بهذه البيانات. تأكدي من رقم الطلب ورقم الموبايل المستخدم عند الطلب.",
        },
        { status: 404 }
      );
    }

    // Only expose first name (minimize PII)
    const firstName = order.customerName.trim().split(/\s+/)[0] || order.customerName;

    return NextResponse.json({
      order: {
        ...order,
        customerName: firstName,
      },
    });
  } catch (err) {
    console.error("Track order error:", err);
    return NextResponse.json(
      { error: "تعذر البحث عن الطلب حالياً." },
      { status: 500 }
    );
  }
}
