import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { auth } from "@/server/auth/customer";
import { calculateQuote } from "@/lib/pricing";
import { formatEGP, isValidEgyptPhone, normalizeEgyptPhone } from "@/lib/format";
import { uploadAuthenticatedReceipt } from "@/server/media/cloudinary";
import { notifyNewOrder } from "@/server/notify/telegram";
import { checkRateLimit, getClientIpHash } from "@/server/security/rate-limit";

const orderInputSchema = z.object({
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
  governorate: z.string().min(2).max(60),
  addressLine: z.string().min(4).max(300),
  customerNotes: z.string().max(300).optional(),
  couponCode: z.string().max(40).optional(),
  usePoints: z.boolean().optional(),
  paymentChannel: z.enum(["INSTAPAY", "WALLET"]),
  paymentPlan: z.enum(["DEPOSIT_COD", "FULL"]),
  receiptDataUrl: z.string().min(20),
  transactionRef: z.string().max(80).optional(),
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

    const body = await req.json();
    const parsed = orderInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "يرجى التأكد من استكمال جميع البيانات المطلوبة." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (!isValidEgyptPhone(input.phone)) {
      return NextResponse.json(
        { error: "يرجى إدخال رقم موبايل مصري صحيح يبدأ بـ 01." },
        { status: 400 }
      );
    }

    // Validate image data URI header
    if (!input.receiptDataUrl.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "صيغة ملف الإيصال غير صالحة. يرجى رفع صورة فقط." },
        { status: 400 }
      );
    }

    // Load live DB truth for pricing & settings
    const [settings, productsRaw, discounts, coupons, shippingZones, session, termsPage] =
      await Promise.all([
        prisma.storeSetting.findUnique({ where: { id: 1 } }),
        prisma.product.findMany({
          where: { status: "ACTIVE" },
          include: {
            images: { orderBy: { sortOrder: "asc" } },
            options: true,
            variants: true,
          },
        }),
        prisma.discount.findMany({ where: { isActive: true } }),
        prisma.coupon.findMany({ where: { isActive: true } }),
        prisma.shippingZone.findMany(),
        auth().catch(() => null),
        prisma.page.findUnique({ where: { slug: "policies/terms" } }),
      ]);

    if (!settings) {
      return NextResponse.json(
        { error: "إعدادات المتجر غير مهيأة." },
        { status: 500 }
      );
    }

    if (settings.storePaused) {
      return NextResponse.json(
        { error: settings.pauseMessage || "استقبال الطلبات متوقف مؤقتاً." },
        { status: 403 }
      );
    }

    const user = session?.user?.id
      ? await prisma.user.findUnique({ where: { id: session.user.id } })
      : null;

    // Server-side source of truth pricing calculation
    const quote = calculateQuote(
      {
        items: input.items,
        governorate: input.governorate,
        couponCode: input.couponCode,
        usePoints: Boolean(user && input.usePoints),
        userPointsBalance: user?.pointsBalance ?? 0,
        paymentChannel: input.paymentChannel,
        paymentPlan: input.paymentPlan,
      },
      {
        products: productsRaw.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          slug: p.slug,
          shortDescription: p.shortDescription,
          details: p.details,
          categoryId: p.categoryId,
          subSectionId: p.subSectionId ?? undefined,
          price: p.price,
          compareAtPrice: p.compareAtPrice ?? undefined,
          fulfillment: p.fulfillment,
          outOfStockBehavior: p.outOfStockBehavior,
          leadTimeMinDays: p.leadTimeMinDays ?? undefined,
          leadTimeMaxDays: p.leadTimeMaxDays ?? undefined,
          materialsCostType: p.materialsCostType ?? undefined,
          materialsCostValue: p.materialsCostValue ?? undefined,
          allowCustomName: p.allowCustomName,
          customNameMaxLen: p.customNameMaxLen,
          allowNotes: p.allowNotes,
          isBestSeller: p.isBestSeller,
          isNewArrival: p.isNewArrival,
          status: p.status,
          images: p.images.map((i) => i.url),
          options: p.options.map((o) => ({
            id: o.id,
            type: o.type,
            label: o.label,
            hexColor: o.hexColor ?? undefined,
            priceDelta: o.priceDelta,
            isAvailable: o.isAvailable,
          })),
          variants: p.variants.map((v) => ({
            id: v.id,
            colorOptionId: v.colorOptionId ?? undefined,
            sizeOptionId: v.sizeOptionId ?? undefined,
            stock: v.stock,
            sku: v.sku ?? undefined,
          })),
          ratingAvg: 5,
          ratingCount: 0,
          createdAt: p.createdAt.toISOString(),
        })),
        discounts: discounts.map((d) => ({
          id: d.id,
          name: d.name,
          scope: d.scope,
          categoryId: d.categoryId ?? undefined,
          subSectionId: d.subSectionId ?? undefined,
          productId: d.productId ?? undefined,
          type: d.type,
          value: d.value,
          isActive: d.isActive,
        })),
        coupons: coupons.map((c) => ({
          id: c.id,
          code: c.code,
          type: c.type,
          value: c.value,
          maxDiscount: c.maxDiscount ?? undefined,
          minSubtotal: c.minSubtotal ?? undefined,
          scope: c.scope,
          categoryId: c.categoryId ?? undefined,
          usageLimit: c.usageLimit ?? undefined,
          usedCount: c.usedCount,
          isActive: c.isActive,
        })),
        shippingZones: shippingZones.map((z) => ({
          id: z.id,
          governorate: z.governorate,
          area: z.area ?? undefined,
          fee: z.fee,
          etaMinDays: z.etaMinDays,
          etaMaxDays: z.etaMaxDays,
          isCovered: z.isCovered,
          codAvailable: z.codAvailable,
          sortOrder: z.sortOrder,
        })),
        settings,
      }
    );

    if (quote.errors.length > 0 || quote.lines.length === 0) {
      return NextResponse.json(
        { error: quote.errors[0] ?? "السلة فارغة أو تحتوي على منتجات غير متاحة." },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizeEgyptPhone(input.phone);

    // Enforce per-customer single-use coupon rule (by userId OR normalized phone)
    if (quote.appliedCouponCode) {
      const matchedCoupon = coupons.find(
        (c) => c.code.toUpperCase() === quote.appliedCouponCode?.toUpperCase()
      );
      if (
        matchedCoupon?.usageLimit &&
        matchedCoupon.usedCount >= matchedCoupon.usageLimit
      ) {
        return NextResponse.json(
          { error: "تم استنفاد الحد الأقصى لاستخدام كود الخصم." },
          { status: 400 }
        );
      }

      const previousUse = await prisma.order.findFirst({
        where: {
          couponCode: {
            equals: quote.appliedCouponCode,
            mode: "insensitive",
          },
          status: { notIn: ["CANCELLED", "DEPOSIT_REJECTED"] },
          OR: [
            ...(user ? [{ userId: user.id }] : []),
            { phone: normalizedPhone },
          ],
        },
        select: { id: true },
      });

      if (previousUse) {
        return NextResponse.json(
          {
            error:
              "لقد قمتِ باستخدام كود الخصم هذا من قبل (مسموح باستخدامه مرة واحدة فقط لكل عميل).",
          },
          { status: 400 }
        );
      }
    }

    // Upload payment receipt privately to Cloudinary as `authenticated`
    const uploaded = await uploadAuthenticatedReceipt(
      input.receiptDataUrl,
      "orders"
    );

    // Atomic DB transaction: create order, reserve stock, redeem points, increment coupon
    const createdOrder = await prisma.$transaction(async (tx) => {
      // Reserve ready stock atomically
      for (const line of quote.lines) {
        if (line.fulfillment === "READY_TO_SHIP") {
          const prod = productsRaw.find((p) => p.id === line.productId);
          const variant = prod?.variants.find(
            (v) =>
              (v.colorOptionId ?? undefined) === line.colorOptionId &&
              (v.sizeOptionId ?? undefined) === line.sizeOptionId
          );
          if (variant) {
            const res = await tx.productVariant.updateMany({
              where: { id: variant.id, stock: { gte: line.quantity } },
              data: { stock: { decrement: line.quantity } },
            });
            if (res.count === 0) {
              throw new Error(`الكمية المطلوبة غير متوفرة حالياً من "${line.productName}".`);
            }
          }
        }
      }

      // Compute next order number KORO-1001+ (guaranteed unique even when seq starts at 1)
      const latest = await tx.order.findFirst({
        orderBy: { seq: "desc" },
        select: { seq: true, orderNumber: true },
      });
      const parsedLast = latest?.orderNumber
        ? parseInt(latest.orderNumber.replace(/\D/g, ""), 10) || 1000
        : 1000;
      const nextNum = Math.max(1001 + (latest?.seq ?? 0), parsedLast + 1);
      const orderNumber = `KORO-${nextNum}`;

      const ord = await tx.order.create({
        data: {
          orderNumber,
          userId: user?.id,
          source: "WEBSITE",
          customerName: input.customerName.trim(),
          phone: normalizedPhone,
          governorate: input.governorate,
          addressLine: input.addressLine.trim(),
          customerNotes: input.customerNotes?.trim() || undefined,
          shippingZoneFee: quote.shippingZoneFee,
          shippingCharged: quote.shippingCharged,
          subtotal: quote.subtotal,
          discountTotal: quote.discountTotal,
          discountSource: quote.discountSource,
          discountLabel: quote.discountLabel,
          couponCode: quote.appliedCouponCode,
          pointsRedeemed: quote.pointsRedeemed,
          pointsValue: quote.pointsValue,
          total: quote.total,
          depositAmount: quote.depositAmount,
          amountDueNow: quote.amountDueNow,
          remainderCOD: quote.remainderCOD,
          paymentChannel: input.paymentChannel,
          paymentPlan:
            quote.shippingZone && !quote.shippingZone.codAvailable
              ? "FULL"
              : input.paymentPlan,
          receiptPublicId: uploaded.publicId,
          receiptFormat: uploaded.format,
          transactionRef: input.transactionRef?.trim() || undefined,
          status: "PENDING_DEPOSIT_REVIEW",
          pointsEarnRate: settings.loyaltyEarnPercent,
          pointsEarned: quote.estimatedPointsToEarn,
          termsVersion: termsPage?.version ?? 1,
          ipHash,
          items: {
            create: quote.lines.map((l) => ({
              productId: l.productId,
              productName: l.productName,
              productCode: l.productCode,
              image: l.image,
              colorLabel: l.colorLabel,
              sizeLabel: l.sizeLabel,
              unitBasePrice: l.unitBasePrice,
              optionsDelta: l.optionsDelta,
              unitPrice: l.unitPrice,
              unitDiscount: l.unitAutoDiscount,
              quantity: l.quantity,
              lineTotal: l.lineSubtotal,
              fulfillment: l.fulfillment,
              materialsCostPerUnit: l.materialsCostPerUnit,
              reservedQty: l.fulfillment === "READY_TO_SHIP" ? l.quantity : 0,
              customName: l.customName,
              notes: l.notes,
            })),
          },
          history: {
            create: {
              toStatus: "PENDING_DEPOSIT_REVIEW",
              actor: input.customerName.trim(),
            },
          },
        },
      });

      if (quote.appliedCouponCode) {
        const matchedCoupon = coupons.find(
          (c) => c.code.toUpperCase() === quote.appliedCouponCode?.toUpperCase()
        );
        const updatedCoupon = await tx.coupon.updateMany({
          where: {
            code: quote.appliedCouponCode,
            ...(matchedCoupon?.usageLimit
              ? { usedCount: { lt: matchedCoupon.usageLimit } }
              : {}),
          },
          data: { usedCount: { increment: 1 } },
        });
        if (updatedCoupon.count === 0) {
          throw new Error("تم استنفاد الحد الأقصى لاستخدام كود الخصم.");
        }
      }

      if (user && quote.pointsRedeemed > 0) {
        const updatedUser = await tx.user.update({
          where: { id: user.id },
          data: { pointsBalance: { decrement: quote.pointsRedeemed } },
        });
        await tx.loyaltyTransaction.create({
          data: {
            userId: user.id,
            orderId: ord.id,
            type: "REDEEM",
            points: -quote.pointsRedeemed,
            balanceAfter: updatedUser.pointsBalance,
            note: `استبدال نقاط في الطلب ${orderNumber}`,
          },
        });
      }

      return ord;
    });

    // Send instant Telegram alert (non-blocking)
    await notifyNewOrder({
      orderNumber: createdOrder.orderNumber,
      customerName: createdOrder.customerName,
      phone: createdOrder.phone,
      governorate: createdOrder.governorate,
      totalEgp: formatEGP(createdOrder.total),
      dueNowEgp: formatEGP(createdOrder.amountDueNow),
      itemsSummary: quote.lines
        .map((l) => `${l.productName} ×${l.quantity}`)
        .join("، "),
      paymentLabel:
        createdOrder.paymentPlan === "FULL"
          ? `كامل (${createdOrder.paymentChannel})`
          : `عربون (${createdOrder.paymentChannel})`,
    });

    return NextResponse.json({
      ok: true,
      orderNumber: createdOrder.orderNumber,
      orderId: createdOrder.id,
    });
  } catch (err) {
    console.error("Place order error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "حدث خطأ أثناء تأكيد الطلب.",
      },
      { status: 500 }
    );
  }
}
