import type {
  CartItemInput,
  Coupon,
  Discount,
  DiscountSource,
  Fulfillment,
  PaymentChannel,
  PaymentPlan,
  Product,
  ShippingZone,
  StoreSettings,
} from "@/types/domain";

export interface QuotedLine {
  key: string;
  productId: string;
  variantId?: string;
  productName: string;
  productCode: string;
  slug: string;
  image: string;
  colorOptionId?: string;
  colorLabel?: string;
  sizeOptionId?: string;
  sizeLabel?: string;
  unitBasePrice: number;
  optionsDelta: number;
  unitPrice: number;
  unitAutoDiscount: number;
  quantity: number;
  lineSubtotal: number;
  fulfillment: Fulfillment;
  convertedToMto: boolean;
  materialsCostPerUnit: number;
  customName?: string;
  notes?: string;
}

export interface QuoteInput {
  items: CartItemInput[];
  governorate?: string;
  area?: string;
  requireGovernorate?: boolean;
  couponCode?: string;
  usePoints?: boolean;
  userPointsBalance?: number;
  paymentChannel: PaymentChannel;
  paymentPlan: PaymentPlan;
  now?: Date;
}

export interface QuoteContext {
  products: Product[];
  discounts: Discount[];
  coupons: Coupon[];
  shippingZones: ShippingZone[];
  settings: StoreSettings;
}

export interface QuoteResult {
  lines: QuotedLine[];
  errors: string[];
  notices: string[];
  subtotal: number;
  autoDiscountTotal: number;
  couponDiscountTotal: number;
  discountTotal: number;
  discountSource: DiscountSource;
  discountLabel?: string;
  appliedCouponId?: string;
  appliedCouponCode?: string;
  couponMessage?: string;
  shippingZone?: ShippingZone;
  shippingZoneFee: number;
  shippingCharged: number;
  freeShippingRemaining: number | null;
  qualifiesForFreeShipping: boolean;
  maxRedeemablePoints: number;
  pointsRedeemed: number;
  pointsValue: number;
  total: number;
  /** Internal breakdown — NEVER shown to customer, only in Admin */
  internalMaterialsDeposit: number;
  depositAmount: number;
  amountDueNow: number;
  remainderCOD: number;
  estimatedPointsToEarn: number;
  hasMadeToOrder: boolean;
  quoteHash: string;
}

function isWithinDateWindow(
  startsAt: string | undefined,
  endsAt: string | undefined,
  nowMs: number
): boolean {
  if (startsAt) {
    const s = Date.parse(startsAt);
    if (!Number.isNaN(s) && nowMs < s) return false;
  }
  if (endsAt) {
    const e = Date.parse(endsAt);
    if (!Number.isNaN(e) && nowMs > e) return false;
  }
  return true;
}

/**
 * Picks the SINGLE BEST applicable auto-discount for a product line (never stacks multiple auto-discounts).
 */
function calcBestAutoDiscountForLine(
  product: Product,
  unitPrice: number,
  discounts: Discount[],
  nowMs: number
): { amount: number; label?: string } {
  let bestAmount = 0;
  let bestLabel: string | undefined;

  for (const d of discounts) {
    if (!d.isActive) continue;
    if (!isWithinDateWindow(d.startsAt, d.endsAt, nowMs)) continue;

    const matches =
      d.scope === "STORE" ||
      (d.scope === "CATEGORY" && d.categoryId === product.categoryId) ||
      (d.scope === "SUBSECTION" && d.subSectionId === product.subSectionId) ||
      (d.scope === "PRODUCT" && d.productId === product.id);
    if (!matches) continue;

    const amount =
      d.type === "PERCENT"
        ? Math.min(unitPrice, Math.round((unitPrice * d.value) / 100))
        : Math.min(d.value, unitPrice);

    if (amount > bestAmount) {
      bestAmount = amount;
      bestLabel = d.name;
    }
  }

  return { amount: bestAmount, label: bestLabel };
}

function calcMaterialsCostPerUnit(
  product: Product,
  unitPrice: number,
  settings: StoreSettings
): number {
  const type = product.materialsCostType ?? settings.defaultMaterialsCostType;
  const value = product.materialsCostValue ?? settings.defaultMaterialsCostValue;
  if (type === "PERCENT") {
    return Math.round((unitPrice * value) / 100);
  }
  return Math.min(value, unitPrice);
}

function buildQuoteHash(parts: {
  subtotal: number;
  discountTotal: number;
  shippingCharged: number;
  pointsRedeemed: number;
  total: number;
  depositAmount: number;
  amountDueNow: number;
  lineCount: number;
}): string {
  return [
    parts.lineCount,
    parts.subtotal,
    parts.discountTotal,
    parts.shippingCharged,
    parts.pointsRedeemed,
    parts.total,
    parts.depositAmount,
    parts.amountDueNow,
  ].join(":");
}

/**
 * Pure, deterministic pricing & deposit engine (all money in integer piasters, 1 EGP = 100).
 * Server is the sole source of truth; client calls /api/quote or uses this only for optimistic display.
 */
export function calculateQuote(
  input: QuoteInput,
  ctx: QuoteContext
): QuoteResult {
  const nowMs = (input.now ?? new Date()).getTime();
  const errors: string[] = [];
  const notices: string[] = [];
  const lines: QuotedLine[] = [];

  let subtotal = 0;
  let autoDiscountTotal = 0;
  const autoDiscountLabels = new Set<string>();

  for (const item of input.items) {
    const product = ctx.products.find(
      (p) => p.id === item.productId && p.status === "ACTIVE"
    );
    if (!product) {
      notices.push("تم إزالة منتج غير متاح من السلة.");
      continue;
    }

    const qty = Math.max(1, Math.min(20, Math.floor(item.quantity)));
    const colorOpt = item.colorOptionId
      ? product.options.find(
          (o) =>
            o.id === item.colorOptionId &&
            o.type === "COLOR" &&
            o.isAvailable
        )
      : undefined;
    const sizeOpt = item.sizeOptionId
      ? product.options.find(
          (o) =>
            o.id === item.sizeOptionId &&
            o.type === "SIZE" &&
            o.isAvailable
        )
      : undefined;

    if (item.colorOptionId && !colorOpt) {
      errors.push(`اللون المختار غير متاح حالياً لمنتج "${product.name}".`);
      continue;
    }
    if (item.sizeOptionId && !sizeOpt) {
      errors.push(`المقاس المختار غير متاح حالياً لمنتج "${product.name}".`);
      continue;
    }

    const optionsDelta =
      (colorOpt?.priceDelta ?? 0) + (sizeOpt?.priceDelta ?? 0);
    const unitPrice = product.price + optionsDelta;

    // Fulfillment & stock rule (whole line converts to MTO if qty > stock)
    let fulfillment: Fulfillment = product.fulfillment;
    let convertedToMto = false;
    let matchedVariantId: string | undefined;

    if (product.fulfillment === "READY_TO_SHIP") {
      const variant = product.variants.find(
        (v) =>
          (v.colorOptionId ?? undefined) === colorOpt?.id &&
          (v.sizeOptionId ?? undefined) === sizeOpt?.id
      );
      const availableStock = variant?.stock ?? 0;

      if (availableStock < qty) {
        if (product.outOfStockBehavior === "CONVERT_TO_MTO") {
          fulfillment = "MADE_TO_ORDER";
          convertedToMto = true;
        } else {
          errors.push(`الكمية المطلوبة غير متوفرة حالياً من "${product.name}".`);
        }
      } else {
        matchedVariantId = variant?.id;
      }
    }

    const { amount: unitAutoDiscount, label } = calcBestAutoDiscountForLine(
      product,
      unitPrice,
      ctx.discounts,
      nowMs
    );
    if (unitAutoDiscount > 0 && label) {
      autoDiscountLabels.add(label);
    }

    const materialsCostPerUnit =
      fulfillment === "MADE_TO_ORDER"
        ? calcMaterialsCostPerUnit(product, unitPrice, ctx.settings)
        : 0;

    const lineSubtotal = unitPrice * qty;
    subtotal += lineSubtotal;
    autoDiscountTotal += unitAutoDiscount * qty;

    const sanitizedCustomName = product.allowCustomName
      ? item.customName
          ?.replace(/[\u0000-\u001F\u007F]/g, "")
          .trim()
          .slice(0, product.customNameMaxLen || 20) || undefined
      : undefined;

    const sanitizedNotes = product.allowNotes
      ? item.notes
          ?.replace(/[\u0000-\u001F\u007F]/g, "")
          .trim()
          .slice(0, 300) || undefined
      : undefined;

    lines.push({
      key: item.key,
      productId: product.id,
      variantId: matchedVariantId,
      productName: product.name,
      productCode: product.code,
      slug: product.slug,
      image: product.images[0] ?? "/images/categories/women.jpeg",
      colorOptionId: colorOpt?.id,
      colorLabel: colorOpt?.label,
      sizeOptionId: sizeOpt?.id,
      sizeLabel: sizeOpt?.label,
      unitBasePrice: product.price,
      optionsDelta,
      unitPrice,
      unitAutoDiscount,
      quantity: qty,
      lineSubtotal,
      fulfillment,
      convertedToMto,
      materialsCostPerUnit,
      customName: sanitizedCustomName,
      notes: sanitizedNotes,
    });
  }

  // Coupon evaluation
  let couponDiscountTotal = 0;
  let candidateCouponId: string | undefined;
  let candidateCouponCode: string | undefined;
  let couponMessage: string | undefined;

  const trimmedCode = input.couponCode?.trim().toUpperCase();
  if (trimmedCode) {
    const coupon = ctx.coupons.find(
      (c) => c.code.toUpperCase() === trimmedCode && c.isActive
    );
    if (!coupon || !isWithinDateWindow(coupon.startsAt, coupon.endsAt, nowMs)) {
      couponMessage = "كود الخصم غير صحيح أو منتهي الصلاحية.";
    } else if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      couponMessage = "تم استنفاد الحد الأقصى لاستخدام كود الخصم.";
    } else if (coupon.minSubtotal && subtotal < coupon.minSubtotal) {
      couponMessage = `الحد الأدنى لتفعيل الكود هو ${Math.round(
        coupon.minSubtotal / 100
      )} ج.م.`;
    } else {
      const eligibleSubtotal =
        coupon.scope === "STORE"
          ? subtotal
          : lines
              .filter((l) => {
                const p = ctx.products.find((pr) => pr.id === l.productId);
                if (!p) return false;
                if (coupon.scope === "CATEGORY")
                  return coupon.categoryId === p.categoryId;
                if (coupon.scope === "SUBSECTION")
                  return coupon.subSectionId === p.subSectionId;
                if (coupon.scope === "PRODUCT")
                  return coupon.productId === p.id;
                return false;
              })
              .reduce((acc, l) => acc + l.lineSubtotal, 0);

      if (eligibleSubtotal <= 0) {
        couponMessage = "كود الخصم لا ينطبق على المنتجات الموجودة في السلة.";
      } else {
        let rawCoupon =
          coupon.type === "PERCENT"
            ? Math.round((eligibleSubtotal * coupon.value) / 100)
            : Math.min(coupon.value, eligibleSubtotal);

        if (coupon.maxDiscount) {
          rawCoupon = Math.min(rawCoupon, coupon.maxDiscount);
        }
        couponDiscountTotal = rawCoupon;
        candidateCouponId = coupon.id;
        candidateCouponCode = coupon.code;
      }
    }
  }

  // SINGLE DISCOUNT RULE: Auto-discount and Coupon NEVER stack; server applies max(auto, coupon)
  let discountTotal = 0;
  let discountSource: DiscountSource = "NONE";
  let discountLabel: string | undefined;
  let appliedCouponId: string | undefined;
  let appliedCouponCode: string | undefined;

  if (couponDiscountTotal > 0 && couponDiscountTotal > autoDiscountTotal) {
    discountTotal = Math.min(subtotal, couponDiscountTotal);
    discountSource = "COUPON";
    discountLabel = `كود خصم (${candidateCouponCode})`;
    appliedCouponId = candidateCouponId;
    appliedCouponCode = candidateCouponCode;
    couponMessage = "تم تطبيق كود الخصم بنجاح ✨";
  } else if (autoDiscountTotal > 0) {
    discountTotal = Math.min(subtotal, autoDiscountTotal);
    discountSource = "AUTO";
    discountLabel =
      autoDiscountLabels.size > 0
        ? Array.from(autoDiscountLabels).join(" / ")
        : "خصم تلقائي";
    if (candidateCouponCode) {
      couponMessage = "تم تطبيق الخصم الأفضل لكِ تلقائياً ✨";
    }
  }

  const merchAfterDiscount = Math.max(0, subtotal - discountTotal);

  // Shipping lookup (exact governorate + area match first, then governorate default)
  const shippingZone = input.governorate
    ? ctx.shippingZones.find(
        (z) =>
          z.governorate === input.governorate &&
          z.isCovered &&
          (input.area ? z.area === input.area : !z.area)
      ) ??
      ctx.shippingZones.find(
        (z) => z.governorate === input.governorate && z.isCovered && !z.area
      )
    : undefined;

  if (input.requireGovernorate && !shippingZone) {
    errors.push("يرجى اختيار محافظة متاح التوصيل إليها.");
  } else if (input.governorate && !shippingZone) {
    errors.push("عذراً، الشحن غير متاح لهذه المحافظة حالياً.");
  }

  const shippingZoneFee = shippingZone?.fee ?? 0;

  const threshold = ctx.settings.freeShippingThreshold;
  const qualifiesForFreeShipping =
    threshold !== null &&
    threshold > 0 &&
    merchAfterDiscount >= threshold &&
    subtotal > 0;
  const shippingCharged = qualifiesForFreeShipping ? 0 : shippingZoneFee;
  const freeShippingRemaining =
    threshold !== null && threshold > 0 && !qualifiesForFreeShipping
      ? Math.max(0, threshold - merchAfterDiscount)
      : null;

  // Loyalty points (CAN stack with the winning discount; 1 point = pointValuePiasters)
  const balance = Math.max(0, input.userPointsBalance ?? 0);
  const pointValuePiasters = ctx.settings.pointValuePiasters || 100;
  const maxRedeemMoney = Math.round(
    (merchAfterDiscount * ctx.settings.maxRedeemPercent) / 100
  );
  const maxRedeemablePoints = Math.min(
    balance,
    Math.floor(maxRedeemMoney / pointValuePiasters)
  );
  const pointsRedeemed = input.usePoints ? maxRedeemablePoints : 0;
  const pointsValue = pointsRedeemed * pointValuePiasters;

  const total = Math.max(
    0,
    merchAfterDiscount + shippingCharged - pointsValue
  );

  // Deposit calculation:
  // Ready items -> zone.fee (EVEN IF FREE SHIPPING!)
  // MTO items -> zone.fee + sum(materialsCostPerUnit * qty)
  // Capped at total
  const internalMaterialsDeposit = lines.reduce(
    (acc, l) =>
      acc +
      (l.fulfillment === "MADE_TO_ORDER"
        ? l.materialsCostPerUnit * l.quantity
        : 0),
    0
  );

  const rawDeposit = shippingZoneFee + internalMaterialsDeposit;
  const depositAmount = Math.min(total, rawDeposit);

  // If zone does not support COD, force full payment
  const effectivePlan: PaymentPlan =
    shippingZone && !shippingZone.codAvailable ? "FULL" : input.paymentPlan;

  const amountDueNow = effectivePlan === "FULL" ? total : depositAmount;
  const remainderCOD = Math.max(0, total - amountDueNow);

  // Estimated points to earn: products after discount - points used (excluding shipping)
  const eligibleForEarn = Math.max(0, merchAfterDiscount - pointsValue);
  const estimatedPointsToEarn = Math.floor(
    (eligibleForEarn * ctx.settings.loyaltyEarnPercent) /
      100 /
      pointValuePiasters
  );

  const hasMadeToOrder = lines.some((l) => l.fulfillment === "MADE_TO_ORDER");

  const quoteHash = buildQuoteHash({
    lineCount: lines.length,
    subtotal,
    discountTotal,
    shippingCharged,
    pointsRedeemed,
    total,
    depositAmount,
    amountDueNow,
  });

  return {
    lines,
    errors,
    notices,
    subtotal,
    autoDiscountTotal,
    couponDiscountTotal,
    discountTotal,
    discountSource,
    discountLabel,
    appliedCouponId,
    appliedCouponCode,
    couponMessage,
    shippingZone,
    shippingZoneFee,
    shippingCharged,
    freeShippingRemaining,
    qualifiesForFreeShipping,
    maxRedeemablePoints,
    pointsRedeemed,
    pointsValue,
    total,
    internalMaterialsDeposit,
    depositAmount,
    amountDueNow,
    remainderCOD,
    estimatedPointsToEarn,
    hasMadeToOrder,
    quoteHash,
  };
}
