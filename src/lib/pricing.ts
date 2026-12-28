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
  couponCode?: string;
  usePoints?: boolean;
  userPointsBalance?: number;
  paymentChannel: PaymentChannel;
  paymentPlan: PaymentPlan;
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
}

function calcAutoDiscountsForLine(
  product: Product,
  unitPrice: number,
  discounts: Discount[]
): { amount: number; labels: string[] } {
  let total = 0;
  const labels: string[] = [];

  for (const d of discounts) {
    if (!d.isActive) continue;
    const matches =
      d.scope === "STORE" ||
      (d.scope === "CATEGORY" && d.categoryId === product.categoryId) ||
      (d.scope === "SUBSECTION" && d.subSectionId === product.subSectionId) ||
      (d.scope === "PRODUCT" && d.productId === product.id);
    if (!matches) continue;

    const remaining = Math.max(0, unitPrice - total);
    if (remaining <= 0) break;

    const amount =
      d.type === "PERCENT"
        ? Math.min(remaining, Math.round((unitPrice * d.value) / 100))
        : Math.min(d.value, remaining);
    if (amount > 0) {
      total += amount;
      labels.push(d.name);
    }
  }
  return { amount: total, labels };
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

/**
 * Pure, deterministic pricing & deposit engine.
 * Designed to be lifted directly into `src/server/pricing/engine.ts` in Phase 2.
 */
export function calculateQuote(
  input: QuoteInput,
  ctx: QuoteContext
): QuoteResult {
  const errors: string[] = [];
  const notices: string[] = [];
  const lines: QuotedLine[] = [];

  let subtotal = 0;
  let autoDiscountTotal = 0;
  let autoDiscountLabel: string | undefined;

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
          (o) => o.id === item.colorOptionId && o.type === "COLOR"
        )
      : undefined;
    const sizeOpt = item.sizeOptionId
      ? product.options.find(
          (o) => o.id === item.sizeOptionId && o.type === "SIZE"
        )
      : undefined;

    const optionsDelta =
      (colorOpt?.priceDelta ?? 0) + (sizeOpt?.priceDelta ?? 0);
    const unitPrice = product.price + optionsDelta;

    // Fulfillment & stock rule (per Q6: whole line converts to MTO if qty > stock)
    let fulfillment: Fulfillment = product.fulfillment;
    let convertedToMto = false;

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
      }
    }

    const { amount: unitAutoDiscount, labels } = calcAutoDiscountsForLine(
      product,
      unitPrice,
      ctx.discounts
    );
    if (unitAutoDiscount > 0 && labels.length > 0 && !autoDiscountLabel) {
      autoDiscountLabel = labels.join(" + ");
    }

    const materialsCostPerUnit =
      fulfillment === "MADE_TO_ORDER"
        ? calcMaterialsCostPerUnit(product, unitPrice, ctx.settings)
        : 0;

    const lineSubtotal = unitPrice * qty;
    subtotal += lineSubtotal;
    autoDiscountTotal += unitAutoDiscount * qty;

    lines.push({
      key: item.key,
      productId: product.id,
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
      customName: product.allowCustomName ? item.customName?.trim() : undefined,
      notes: product.allowNotes ? item.notes?.trim() : undefined,
    });
  }

  // Coupon evaluation
  let couponDiscountTotal = 0;
  let appliedCouponCode: string | undefined;
  let couponMessage: string | undefined;

  const trimmedCode = input.couponCode?.trim().toUpperCase();
  if (trimmedCode) {
    const coupon = ctx.coupons.find(
      (c) => c.code.toUpperCase() === trimmedCode && c.isActive
    );
    if (!coupon) {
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
                return p && coupon.categoryId === p.categoryId;
              })
              .reduce((acc, l) => acc + l.lineSubtotal, 0);

      let rawCoupon =
        coupon.type === "PERCENT"
          ? Math.round((eligibleSubtotal * coupon.value) / 100)
          : Math.min(coupon.value, eligibleSubtotal);

      if (coupon.maxDiscount) {
        rawCoupon = Math.min(rawCoupon, coupon.maxDiscount);
      }
      couponDiscountTotal = rawCoupon;
      appliedCouponCode = coupon.code;
    }
  }

  // Stackable discounts: automatic discounts + coupon code combine cleanly (capped at subtotal)
  const combinedDiscount = Math.min(
    subtotal,
    autoDiscountTotal + couponDiscountTotal
  );
  let discountTotal = combinedDiscount;
  let discountSource: DiscountSource = "NONE";
  let discountLabel: string | undefined;

  if (autoDiscountTotal > 0 && couponDiscountTotal > 0) {
    discountSource = "COUPON";
    discountLabel = `${autoDiscountLabel ?? "خصم تلقائي"} + كود (${appliedCouponCode})`;
    couponMessage = "تم تطبيق كود الخصم بالإضافة إلى الخصم التلقائي ✨";
  } else if (couponDiscountTotal > 0) {
    discountSource = "COUPON";
    discountLabel = `كود خصم (${appliedCouponCode})`;
    couponMessage = "تم تطبيق كود الخصم بنجاح ✨";
  } else if (autoDiscountTotal > 0) {
    discountSource = "AUTO";
    discountLabel = autoDiscountLabel ?? "خصم تلقائي";
  } else {
    discountTotal = 0;
  }

  const merchAfterDiscount = Math.max(0, subtotal - discountTotal);

  // Shipping
  const shippingZone = input.governorate
    ? ctx.shippingZones.find(
        (z) => z.governorate === input.governorate && z.isCovered
      )
    : undefined;
  const shippingZoneFee = shippingZone?.fee ?? 0;

  const threshold = ctx.settings.freeShippingThreshold;
  const qualifiesForFreeShipping =
    threshold !== null && merchAfterDiscount >= threshold && subtotal > 0;
  const shippingCharged = qualifiesForFreeShipping ? 0 : shippingZoneFee;
  const freeShippingRemaining =
    threshold !== null && !qualifiesForFreeShipping
      ? Math.max(0, threshold - merchAfterDiscount)
      : null;

  // Loyalty points (can stack with applied discount; 1 point = pointValuePiasters)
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
  // Ready items -> zone.fee (even if free shipping!)
  // MTO items -> zone.fee + sum(materialsCostPerUnit * qty)
  const internalMaterialsDeposit = lines.reduce(
    (acc, l) =>
      acc + (l.fulfillment === "MADE_TO_ORDER" ? l.materialsCostPerUnit * l.quantity : 0),
    0
  );

  const rawDeposit = shippingZoneFee + internalMaterialsDeposit;
  const depositAmount = Math.min(total, rawDeposit);

  // If zone does not support COD, force full payment
  const effectivePlan: PaymentPlan =
    shippingZone && !shippingZone.codAvailable ? "FULL" : input.paymentPlan;

  const amountDueNow = effectivePlan === "FULL" ? total : depositAmount;
  const remainderCOD = Math.max(0, total - amountDueNow);

  // Estimated points to earn (per Q4: products after discount - points used, excluding shipping)
  const eligibleForEarn = Math.max(0, merchAfterDiscount - pointsValue);
  const estimatedPointsToEarn = Math.floor(
    ((eligibleForEarn * ctx.settings.loyaltyEarnPercent) / 100) /
      pointValuePiasters
  );

  const hasMadeToOrder = lines.some((l) => l.fulfillment === "MADE_TO_ORDER");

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
    appliedCouponCode: discountSource === "COUPON" ? appliedCouponCode : undefined,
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
  };
}
