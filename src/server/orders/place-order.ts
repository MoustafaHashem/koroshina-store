import "server-only";
import { after } from "next/server";
import { prisma } from "@/server/db";
import { calculateQuote, type QuoteContext, type QuoteResult } from "@/lib/pricing";
import { formatEGP, isValidEgyptPhone, normalizeEgyptPhone } from "@/lib/format";
import { deleteCloudinaryAsset } from "@/server/media/cloudinary";
import { notifyNewOrder } from "@/server/notify/telegram";
import type {
  CartItemInput,
  OrderSource,
  OrderStatus,
  PaymentChannel,
  PaymentPlan,
} from "@/types/domain";

export async function loadLiveQuoteContext(): Promise<QuoteContext | null> {
  const [settings, productsRaw, discounts, coupons, shippingZones] =
    await Promise.all([
      prisma.storeSetting.findUnique({ where: { id: 1 } }),
      prisma.product.findMany({
        where: { status: "ACTIVE" },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          options: { orderBy: { sortOrder: "asc" } },
          variants: true,
        },
      }),
      prisma.discount.findMany({ where: { isActive: true } }),
      prisma.coupon.findMany({ where: { isActive: true } }),
      prisma.shippingZone.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);

  if (!settings) return null;

  return {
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
      startsAt: d.startsAt?.toISOString(),
      endsAt: d.endsAt?.toISOString(),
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
      subSectionId: c.subSectionId ?? undefined,
      productId: c.productId ?? undefined,
      usageLimit: c.usageLimit ?? undefined,
      perCustomerLimit: c.perCustomerLimit ?? undefined,
      usedCount: c.usedCount,
      isActive: c.isActive,
      startsAt: c.startsAt?.toISOString(),
      endsAt: c.endsAt?.toISOString(),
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
  };
}

export class OrderError extends Error {
  statusCode: number;
  code?: string;
  quote?: QuoteResult;

  constructor(
    message: string,
    statusCode = 400,
    code?: string,
    quote?: QuoteResult
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.quote = quote;
  }
}

export interface PlaceOrderParams {
  items: CartItemInput[];
  customerName: string;
  phone: string;
  altPhone?: string;
  governorate: string;
  area?: string;
  addressLine: string;
  customerNotes?: string;
  couponCode?: string;
  usePoints?: boolean;
  userId?: string;
  paymentChannel: PaymentChannel;
  paymentPlan: PaymentPlan;
  receiptPublicId?: string;
  receiptFormat?: string;
  transactionRef?: string;
  expectedQuoteHash?: string;
  source?: OrderSource;
  initialStatus?: OrderStatus;
  createdByAdmin?: { id: string; name: string };
  ipHash?: string;
  skipPauseCheck?: boolean;
  sendTelegram?: boolean;
}

/**
 * Shared atomic order placement core used by BOTH customer checkout and Admin manual orders.
 * Guarantees server-only pricing, atomic stock reservation with variantId saved,
 * concurrency-safe KORO-1001+ DB sequence numbering, and compensating receipt cleanup.
 */
export async function placeOrderCore(params: PlaceOrderParams) {
  if (!isValidEgyptPhone(params.phone)) {
    throw new OrderError("يرجى إدخال رقم موبايل مصري صحيح يبدأ بـ 01.", 400);
  }

  const [ctx, termsPage, user] = await Promise.all([
    loadLiveQuoteContext(),
    prisma.page.findUnique({ where: { slug: "policies/terms" } }),
    params.userId
      ? prisma.user.findUnique({ where: { id: params.userId } })
      : Promise.resolve(null),
  ]);

  if (!ctx) {
    throw new OrderError("إعدادات المتجر غير مهيأة.", 500);
  }

  if (!params.skipPauseCheck && ctx.settings.storePaused) {
    throw new OrderError(
      ctx.settings.pauseMessage || "استقبال الطلبات متوقف مؤقتاً.",
      403
    );
  }

  const quote = calculateQuote(
    {
      items: params.items,
      governorate: params.governorate,
      area: params.area,
      requireGovernorate: true,
      couponCode: params.couponCode,
      usePoints: Boolean(user && params.usePoints),
      userPointsBalance: user?.pointsBalance ?? 0,
      paymentChannel: params.paymentChannel,
      paymentPlan: params.paymentPlan,
    },
    ctx
  );

  if (quote.errors.length > 0 || quote.lines.length === 0) {
    throw new OrderError(
      quote.errors[0] ?? "السلة فارغة أو تحتوي على منتجات غير متاحة.",
      400
    );
  }

  // Price-changed handshake for customer checkout
  if (params.expectedQuoteHash && params.expectedQuoteHash !== quote.quoteHash) {
    throw new OrderError(
      "تم تحديث الأسعار أو الشحن منذ قليل. يرجى مراجعة الإجمالي الجديد وتأكيد الطلب.",
      409,
      "PRICE_CHANGED",
      quote
    );
  }

  const normalizedPhone = normalizeEgyptPhone(params.phone);

  // Enforce coupon usageLimit & perCustomerLimit
  if (quote.appliedCouponCode) {
    const matchedCoupon = ctx.coupons.find(
      (c) => c.code.toUpperCase() === quote.appliedCouponCode?.toUpperCase()
    );
    if (
      matchedCoupon?.usageLimit &&
      matchedCoupon.usedCount >= matchedCoupon.usageLimit
    ) {
      throw new OrderError("تم استنفاد الحد الأقصى لاستخدام كود الخصم.", 400);
    }

    const perCustomerLimit = matchedCoupon?.perCustomerLimit ?? 1;
    if (perCustomerLimit > 0) {
      const priorUses = await prisma.order.count({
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
      });
      if (priorUses >= perCustomerLimit) {
        throw new OrderError(
          "لقد قمتِ باستخدام كود الخصم هذا بالحد الأقصى المسموح به.",
          400
        );
      }
    }
  }

  const status: OrderStatus = params.initialStatus ?? "PENDING_DEPOSIT_REVIEW";
  const source: OrderSource = params.source ?? "WEBSITE";
  const effectivePlan: PaymentPlan =
    quote.shippingZone && !quote.shippingZone.codAvailable
      ? "FULL"
      : params.paymentPlan;

  try {
    const createdOrder = await prisma.$transaction(async (tx) => {
      // 1. Atomic stock reservation for READY_TO_SHIP lines
      for (const line of quote.lines) {
        if (line.fulfillment === "READY_TO_SHIP") {
          if (!line.variantId) {
            throw new OrderError(
              `الكمية المطلوبة غير متوفرة حالياً من "${line.productName}".`,
              400
            );
          }
          const res = await tx.productVariant.updateMany({
            where: { id: line.variantId, stock: { gte: line.quantity } },
            data: { stock: { decrement: line.quantity } },
          });
          if (res.count === 0) {
            throw new OrderError(
              `الكمية المطلوبة غير متوفرة حالياً من "${line.productName}".`,
              409
            );
          }
        }
      }

      // 2. Atomic coupon increment
      if (quote.appliedCouponCode) {
        const matchedCoupon = ctx.coupons.find(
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
          throw new OrderError("تم استنفاد الحد الأقصى لاستخدام كود الخصم.", 409);
        }
      }

      // 3. Atomic sequence number (concurrency-safe KORO-1001+)
      const seqRows = await tx.$queryRaw<Array<{ nextval: bigint }>>`
        SELECT nextval(pg_get_serial_sequence('"Order"', 'seq')) AS nextval
      `;
      const seq = Number(seqRows[0]?.nextval ?? 1001);
      const orderNumber = `KORO-${seq}`;

      // 4. Create Order + OrderItems (with variantId & reservedQty) + initial history
      const ord = await tx.order.create({
        data: {
          seq,
          orderNumber,
          userId: user?.id,
          source,
          createdByAdminId: params.createdByAdmin?.id,
          customerName: params.customerName.trim(),
          phone: normalizedPhone,
          altPhone: params.altPhone?.trim() || undefined,
          governorate: params.governorate,
          area: params.area?.trim() || undefined,
          addressLine: params.addressLine.trim(),
          customerNotes: params.customerNotes?.trim() || undefined,
          shippingZoneId: quote.shippingZone?.id,
          shippingZoneFee: quote.shippingZoneFee,
          shippingCharged: quote.shippingCharged,
          subtotal: quote.subtotal,
          discountTotal: quote.discountTotal,
          discountSource: quote.discountSource,
          discountLabel: quote.discountLabel,
          couponId: quote.appliedCouponId,
          couponCode: quote.appliedCouponCode,
          pointsRedeemed: quote.pointsRedeemed,
          pointsValue: quote.pointsValue,
          total: quote.total,
          depositAmount: quote.depositAmount,
          amountDueNow: quote.amountDueNow,
          remainderCOD: quote.remainderCOD,
          paymentChannel: params.paymentChannel,
          paymentPlan: effectivePlan,
          receiptPublicId: params.receiptPublicId,
          receiptFormat: params.receiptFormat,
          transactionRef: params.transactionRef?.trim() || undefined,
          status,
          confirmedAt: status === "CONFIRMED" ? new Date() : undefined,
          pointsEarnRate: ctx.settings.loyaltyEarnPercent,
          pointsEarned: user ? quote.estimatedPointsToEarn : 0,
          termsVersion: termsPage?.version ?? 1,
          ipHash: params.ipHash,
          items: {
            create: quote.lines.map((l) => ({
              productId: l.productId,
              variantId: l.variantId,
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
              toStatus: status,
              actor: params.createdByAdmin
                ? `${params.createdByAdmin.name} (أوردر يدوي)`
                : params.customerName.trim(),
              adminId: params.createdByAdmin?.id,
            },
          },
        },
      });

      // 5. Atomic loyalty points redemption (with balance >= points guard)
      if (user && quote.pointsRedeemed > 0) {
        const dec = await tx.user.updateMany({
          where: { id: user.id, pointsBalance: { gte: quote.pointsRedeemed } },
          data: { pointsBalance: { decrement: quote.pointsRedeemed } },
        });
        if (dec.count === 0) {
          throw new OrderError("رصيد نقاط الولاء غير كافٍ.", 409);
        }
        const updatedUser = await tx.user.findUnique({
          where: { id: user.id },
          select: { pointsBalance: true },
        });
        await tx.loyaltyTransaction.create({
          data: {
            userId: user.id,
            orderId: ord.id,
            type: "REDEEM",
            points: -quote.pointsRedeemed,
            balanceAfter: updatedUser?.pointsBalance ?? 0,
            note: `استبدال نقاط في الطلب ${orderNumber}`,
          },
        });
      }

      return ord;
    });

    if (params.sendTelegram !== false) {
      const sendAlert = () =>
        notifyNewOrder({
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
        }).catch((e) => console.error("Telegram order alert failed:", e));

      try {
        after(sendAlert);
      } catch {
        void sendAlert();
      }
    }

    return { order: createdOrder, quote };
  } catch (err) {
    // Compensating cleanup: remove orphaned Cloudinary receipt if DB transaction rolled back
    if (params.receiptPublicId) {
      void deleteCloudinaryAsset(params.receiptPublicId, "authenticated").catch(
        () => {}
      );
    }
    throw err;
  }
}
