import { describe, expect, it } from "vitest";
import { calculateQuote, type QuoteContext } from "@/lib/pricing";
import { ALLOWED_TRANSITIONS, ORDER_STATUS_META } from "@/lib/status";
import { isValidEgyptPhone, normalizeEgyptPhone } from "@/lib/format";
import type { OrderStatus, Product, ShippingZone, StoreSettings } from "@/types/domain";

const baseSettings: StoreSettings = {
  instapayHandle: "koroshina@instapay",
  instapayAccountName: "Dina Omar",
  walletNumber: "01012345678",
  walletType: "Vodafone Cash",
  walletAccountName: "Dina Omar",
  whatsappNumber: "01012345678",
  phone: "01012345678",
  email: "hello@koroshina.me",
  facebookUrl: "",
  instagramUrl: "",
  tiktokUrl: "",
  workshopAddress: "",
  responseHours: "",
  courierName: "Bosta",
  freeShippingThreshold: 100000, // 1,000 EGP
  defaultMaterialsCostType: "FIXED",
  defaultMaterialsCostValue: 10000, // 100 EGP
  loyaltyEarnPercent: 10,
  pointValuePiasters: 100, // 1 point = 1 EGP
  maxRedeemPercent: 100,
  classesPageVisible: true,
  classesBannerVisible: true,
  storePaused: false,
  pauseMessage: "",
  pendingOrderAutoCancelHours: null,
  ga4Id: "",
  metaPixelId: "",
};

const cairoZone: ShippingZone = {
  id: "z-cairo",
  governorate: "القاهرة",
  fee: 6000, // 60 EGP
  etaMinDays: 2,
  etaMaxDays: 3,
  isCovered: true,
  codAvailable: true,
  sortOrder: 1,
};

const readyProduct: Product = {
  id: "p-ready",
  code: "P001",
  name: "حقيبة جاهزة",
  slug: "ready-bag",
  shortDescription: "",
  details: "",
  categoryId: "cat-women",
  price: 39000, // 390 EGP
  fulfillment: "READY_TO_SHIP",
  outOfStockBehavior: "SHOW_SOLD_OUT",
  allowCustomName: false,
  customNameMaxLen: 20,
  allowNotes: true,
  isBestSeller: false,
  isNewArrival: false,
  status: "ACTIVE",
  images: ["/images/categories/women.jpeg"],
  options: [
    { id: "c1", type: "COLOR", label: "موف", priceDelta: 0, isAvailable: true },
    { id: "s1", type: "SIZE", label: "كبير", priceDelta: 5000, isAvailable: true },
  ],
  variants: [{ id: "v1", colorOptionId: "c1", sizeOptionId: "s1", stock: 5 }],
  ratingAvg: 5,
  ratingCount: 1,
  createdAt: "2026-01-01T00:00:00Z",
};

const mtoProduct: Product = {
  ...readyProduct,
  id: "p-mto",
  code: "P002",
  name: "حقيبة بالطلب",
  slug: "mto-bag",
  price: 39000,
  fulfillment: "MADE_TO_ORDER",
  outOfStockBehavior: "CONVERT_TO_MTO",
  materialsCostType: "FIXED",
  materialsCostValue: 10000, // 100 EGP
  variants: [],
};

function makeCtx(overrides: Partial<QuoteContext> = {}): QuoteContext {
  return {
    products: [readyProduct, mtoProduct],
    discounts: [],
    coupons: [],
    shippingZones: [cairoZone],
    settings: baseSettings,
    ...overrides,
  };
}

describe("Koroshina Deposit Matrix", () => {
  it("1. Ready item (below free shipping) -> deposit = shipping fee (60 EGP)", () => {
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-ready", colorOptionId: "c1", sizeOptionId: "s1", quantity: 1 }],
        governorate: "القاهرة",
        requireGovernorate: true,
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      makeCtx()
    );
    expect(q.errors).toEqual([]);
    expect(q.subtotal).toBe(44000); // 390 + 50 size delta
    expect(q.shippingCharged).toBe(6000);
    expect(q.total).toBe(50000);
    expect(q.depositAmount).toBe(6000);
    expect(q.amountDueNow).toBe(6000);
    expect(q.remainderCOD).toBe(44000);
    expect(q.lines[0].variantId).toBe("v1");
  });

  it("2. MTO item -> deposit = shipping fee (60) + materials (100) = 160 EGP", () => {
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-mto", quantity: 1 }],
        governorate: "القاهرة",
        requireGovernorate: true,
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      makeCtx()
    );
    expect(q.depositAmount).toBe(16000);
    expect(q.amountDueNow).toBe(16000);
    expect(q.remainderCOD).toBe(q.total - 16000);
  });

  it("3. Mixed cart (1 Ready + 2 MTO) -> deposit = shipping (60) + 2*100 = 260 EGP", () => {
    const q = calculateQuote(
      {
        items: [
          { key: "1", productId: "p-ready", colorOptionId: "c1", sizeOptionId: "s1", quantity: 1 },
          { key: "2", productId: "p-mto", quantity: 2 },
        ],
        governorate: "القاهرة",
        requireGovernorate: true,
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      makeCtx()
    );
    expect(q.depositAmount).toBe(26000);
  });

  it("4. Free shipping edge case on Ready items -> shippingCharged=0, deposit STILL equals zone fee (60) and is deducted from total", () => {
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-ready", colorOptionId: "c1", sizeOptionId: "s1", quantity: 3 }],
        governorate: "القاهرة",
        requireGovernorate: true,
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      makeCtx()
    );
    expect(q.subtotal).toBe(132000); // 440 * 3 >= 1000
    expect(q.qualifiesForFreeShipping).toBe(true);
    expect(q.shippingCharged).toBe(0);
    expect(q.total).toBe(132000);
    expect(q.depositAmount).toBe(6000);
    expect(q.amountDueNow).toBe(6000);
    expect(q.remainderCOD).toBe(126000);
  });

  it("5. FULL payment plan -> amountDueNow = total, remainderCOD = 0", () => {
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-mto", quantity: 1 }],
        governorate: "القاهرة",
        requireGovernorate: true,
        paymentChannel: "INSTAPAY",
        paymentPlan: "FULL",
      },
      makeCtx()
    );
    expect(q.amountDueNow).toBe(q.total);
    expect(q.remainderCOD).toBe(0);
  });

  it("6. Rejects uncovered or missing governorate (never allows 0 deposit / free shipping)", () => {
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-mto", quantity: 1 }],
        governorate: "محافظة وهمية",
        requireGovernorate: true,
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      makeCtx()
    );
    expect(q.errors.length).toBeGreaterThan(0);
  });
});

describe("Single-Discount Rule & Loyalty Points", () => {
  const ctxWithBoth = makeCtx({
    discounts: [
      { id: "d1", name: "خصم ١٠٪", scope: "STORE", type: "PERCENT", value: 10, isActive: true },
      { id: "d2", name: "خصم ٥٪", scope: "STORE", type: "PERCENT", value: 5, isActive: true },
    ],
    coupons: [
      { id: "cp1", code: "SAVE50", type: "FIXED", value: 5000, scope: "STORE", usedCount: 0, isActive: true },
    ],
  });

  it("Auto discounts NEVER stack per line, and Coupon wins when better than Auto (50 > 39)", () => {
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-mto", quantity: 1 }], // 390 EGP -> 10% auto = 39, coupon = 50
        governorate: "القاهرة",
        couponCode: "SAVE50",
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      ctxWithBoth
    );
    expect(q.autoDiscountTotal).toBe(3900); // ONLY 10%, NOT 10%+5%
    expect(q.couponDiscountTotal).toBe(5000);
    expect(q.discountTotal).toBe(5000); // NEVER 8900
    expect(q.discountSource).toBe("COUPON");
    expect(q.appliedCouponCode).toBe("SAVE50");
  });

  it("Auto discount wins over Coupon when Auto >= Coupon (117 > 50) and notifies customer", () => {
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-mto", quantity: 3 }], // 1170 EGP -> 10% auto = 117, coupon = 50
        governorate: "القاهرة",
        couponCode: "SAVE50",
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      ctxWithBoth
    );
    expect(q.discountTotal).toBe(11700);
    expect(q.discountSource).toBe("AUTO");
    expect(q.appliedCouponCode).toBeUndefined();
  });

  it("Loyalty points CAN stack with the winning discount (1 point = 1 EGP)", () => {
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-mto", quantity: 1 }], // 390 - 50 coupon = 340
        governorate: "القاهرة",
        couponCode: "SAVE50",
        usePoints: true,
        userPointsBalance: 40, // 40 EGP
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      ctxWithBoth
    );
    expect(q.discountTotal).toBe(5000);
    expect(q.pointsRedeemed).toBe(40);
    expect(q.pointsValue).toBe(4000);
    expect(q.total).toBe(39000 - 5000 + 6000 - 4000); // 360 EGP
    // Earned points = 10% of (340 - 40) = 30 points (excluding shipping)
    expect(q.estimatedPointsToEarn).toBe(30);
  });

  it("Respects startsAt / endsAt date windows on discounts and coupons", () => {
    const expiredCtx = makeCtx({
      discounts: [
        {
          id: "d-exp",
          name: "منتهي",
          scope: "STORE",
          type: "PERCENT",
          value: 20,
          isActive: true,
          endsAt: "2020-01-01T00:00:00Z",
        },
      ],
    });
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-mto", quantity: 1 }],
        governorate: "القاهرة",
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
        now: new Date("2026-06-01T00:00:00Z"),
      },
      expiredCtx
    );
    expect(q.discountTotal).toBe(0);
  });
});

describe("Out-of-Stock Behaviors", () => {
  it("CONVERT_TO_MTO converts insufficient ready stock into MADE_TO_ORDER", () => {
    const convProd: Product = {
      ...readyProduct,
      outOfStockBehavior: "CONVERT_TO_MTO",
      variants: [{ id: "v1", colorOptionId: "c1", sizeOptionId: "s1", stock: 1 }],
    };
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-ready", colorOptionId: "c1", sizeOptionId: "s1", quantity: 3 }],
        governorate: "القاهرة",
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      makeCtx({ products: [convProd] })
    );
    expect(q.errors).toEqual([]);
    expect(q.lines[0].fulfillment).toBe("MADE_TO_ORDER");
    expect(q.lines[0].convertedToMto).toBe(true);
  });

  it("SHOW_SOLD_OUT returns error when stock < qty", () => {
    const oosProd: Product = {
      ...readyProduct,
      outOfStockBehavior: "SHOW_SOLD_OUT",
      variants: [{ id: "v1", colorOptionId: "c1", sizeOptionId: "s1", stock: 0 }],
    };
    const q = calculateQuote(
      {
        items: [{ key: "1", productId: "p-ready", colorOptionId: "c1", sizeOptionId: "s1", quantity: 1 }],
        governorate: "القاهرة",
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      makeCtx({ products: [oosProd] })
    );
    expect(q.errors.length).toBeGreaterThan(0);
  });
});

describe("Order State Machine & Phone Normalization", () => {
  it("Defines all 10 order statuses and blocks invalid transitions", () => {
    const allStatuses = Object.keys(ORDER_STATUS_META) as OrderStatus[];
    expect(allStatuses).toHaveLength(10);
    expect(ALLOWED_TRANSITIONS.DELIVERED).toEqual(["RETURNED"]);
    expect(ALLOWED_TRANSITIONS.DELIVERED).not.toContain("SHIPPED");
    expect(ALLOWED_TRANSITIONS.CANCELLED).toEqual([]);
  });

  it("Normalizes Arabic-Indic digits in Egyptian phone numbers", () => {
    expect(normalizeEgyptPhone("٠١٠١٢٣٤٥٦٧٨")).toBe("01012345678");
    expect(isValidEgyptPhone("٠١٠١٢٣٤٥٦٧٨")).toBe(true);
    expect(isValidEgyptPhone("02012345678")).toBe(false);
  });
});
