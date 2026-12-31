import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { auth } from "@/server/auth/customer";
import { uploadAuthenticatedReceipt } from "@/server/media/cloudinary";
import { checkRateLimit, getClientIpHash } from "@/server/security/rate-limit";
import { OrderError, placeOrderCore } from "@/server/orders/place-order";

const orderPayloadSchema = z.object({
  items: z
    .array(
      z.object({
        key: z.string(),
        productId: z.string(),
        colorOptionId: z.string().optional(),
        sizeOptionId: z.string().optional(),
        quantity: z.number().int().min(1).max(20),
        customName: z.string().max(40).optional(),
        notes: z.string().max(300).optional(),
      })
    )
    .min(1),
  customerName: z.string().min(2).max(100),
  phone: z.string().min(10).max(20),
  altPhone: z.string().max(20).optional(),
  governorate: z.string().min(2).max(60),
  area: z.string().max(80).optional(),
  addressLine: z.string().min(4).max(300),
  customerNotes: z.string().max(300).optional(),
  couponCode: z.string().max(40).optional(),
  usePoints: z.boolean().optional(),
  paymentChannel: z.enum(["INSTAPAY", "WALLET"]),
  paymentPlan: z.enum(["DEPOSIT_COD", "FULL"]),
  receiptDataUrl: z.string().optional(),
  transactionRef: z.string().max(80).optional(),
  expectedQuoteHash: z.string().max(120).optional(),
  termsAccepted: z.literal(true),
});

export async function POST(req: Request) {
  try {
    const ipHash = await getClientIpHash();
    const rl = await checkRateLimit(`place-order:${ipHash}`, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "تم إرسال طلبات كثيرة مؤخراً. يرجى الانتظار قليلاً." },
        { status: 429 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let rawPayload: unknown;
    let receiptInput: Buffer | string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const payloadStr = formData.get("payload");
      const receiptFile = formData.get("receipt");
      if (typeof payloadStr !== "string") {
        return NextResponse.json(
          { error: "بيانات الطلب غير مكتملة." },
          { status: 400 }
        );
      }
      rawPayload = JSON.parse(payloadStr);
      if (receiptFile instanceof File) {
        receiptInput = Buffer.from(await receiptFile.arrayBuffer());
      }
    } else {
      rawPayload = await req.json();
    }

    const parsed = orderPayloadSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "يرجى التأكد من استكمال جميع البيانات المطلوبة." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (!receiptInput && input.receiptDataUrl) {
      receiptInput = input.receiptDataUrl;
    }
    if (!receiptInput) {
      return NextResponse.json(
        { error: "يرجى رفع صورة إيصال التحويل." },
        { status: 400 }
      );
    }

    const [settings, session] = await Promise.all([
      prisma.storeSetting.findUnique({ where: { id: 1 } }),
      auth().catch(() => null),
    ]);

    const maxBytes = (settings?.receiptMaxMB ?? 5) * 1024 * 1024;

    // Validate magic bytes & size, then upload privately as `authenticated`
    let uploaded: { publicId: string; format: string };
    try {
      uploaded = await uploadAuthenticatedReceipt(
        receiptInput,
        "orders",
        maxBytes
      );
    } catch (uploadErr) {
      return NextResponse.json(
        {
          error:
            uploadErr instanceof Error
              ? uploadErr.message
              : "تعذر رفع صورة الإيصال. يرجى المحاولة بصورة JPG أو PNG.",
        },
        { status: 400 }
      );
    }

    const { order } = await placeOrderCore({
      items: input.items,
      customerName: input.customerName,
      phone: input.phone,
      altPhone: input.altPhone,
      governorate: input.governorate,
      area: input.area,
      addressLine: input.addressLine,
      customerNotes: input.customerNotes,
      couponCode: input.couponCode,
      usePoints: input.usePoints,
      userId: session?.user?.id,
      paymentChannel: input.paymentChannel,
      paymentPlan: input.paymentPlan,
      receiptPublicId: uploaded.publicId,
      receiptFormat: uploaded.format,
      transactionRef: input.transactionRef,
      expectedQuoteHash: input.expectedQuoteHash,
      source: "WEBSITE",
      initialStatus: "PENDING_DEPOSIT_REVIEW",
      ipHash,
    });

    return NextResponse.json({
      ok: true,
      orderNumber: order.orderNumber,
      orderId: order.id,
    });
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          quote: err.quote
            ? (() => {
                const { internalMaterialsDeposit: _h, ...pub } = err.quote!;
                void _h;
                return pub;
              })()
            : undefined,
        },
        { status: err.statusCode }
      );
    }
    console.error("Place order error:", err);
    return NextResponse.json(
      { error: "حدث خطأ غير متوقع أثناء تأكيد الطلب. يرجى المحاولة مرة أخرى." },
      { status: 500 }
    );
  }
}
