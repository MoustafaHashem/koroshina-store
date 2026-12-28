"use client";

import { create } from "zustand";
import { signIn, signOut } from "next-auth/react";
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_COURSE,
  INITIAL_CUSTOMER,
  INITIAL_DISCOUNTS,
  INITIAL_FAQS,
  INITIAL_HERO_SLIDES,
  INITIAL_OPTION_PRESETS,
  INITIAL_PAGES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SETTINGS,
  INITIAL_SHIPPING_ZONES,
  INITIAL_SUBSECTIONS,
} from "@/data/mock-data";
import { ALLOWED_TRANSITIONS } from "@/lib/status";
import type {
  Address,
  Category,
  CmsPage,
  Coupon,
  CourseInfo,
  CourseRegistration,
  CustomerUser,
  Discount,
  FaqItem,
  HeroSlide,
  LoyaltyTransaction,
  OptionPreset,
  Order,
  OrderStatus,
  Product,
  RegistrationStatus,
  Review,
  ShippingZone,
  StoreSettings,
  SubSection,
} from "@/types/domain";

async function postAdminAction(action: string, payload: unknown) {
  try {
    const res = await fetch("/api/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function postAccountAction(action: string, payload: unknown) {
  try {
    await fetch("/api/account/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
  } catch {
    // ignore
  }
}

interface AppState {
  hydratedFromServer: boolean;
  hydrateFromServer: () => Promise<void>;

  // Data
  categories: Category[];
  subSections: SubSection[];
  optionPresets: OptionPreset[];
  products: Product[];
  heroSlides: HeroSlide[];
  discounts: Discount[];
  coupons: Coupon[];
  shippingZones: ShippingZone[];
  settings: StoreSettings;
  orders: Order[];
  nextOrderSeq: number;
  reviews: Review[];
  course: CourseInfo;
  courseRegistrations: CourseRegistration[];
  nextCourseSeq: number;
  pages: CmsPage[];
  faqs: FaqItem[];

  // Customer Auth & Account
  isCustomerLoggedIn: boolean;
  customer: CustomerUser;
  loyaltyTransactions: LoyaltyTransaction[];
  wishlist: string[];

  // Admin Auth
  isAdminLoggedIn: boolean;

  // Customer actions
  loginCustomer: () => void;
  logoutCustomer: () => void;
  toggleWishlist: (productId: string) => void;
  addAddress: (addr: Omit<Address, "id">) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;

  // Order actions
  placeOrder: (
    order: Omit<Order, "id" | "orderNumber" | "history" | "createdAt">
  ) => Order;
  transitionOrderStatus: (
    orderId: string,
    toStatus: OrderStatus,
    note?: string,
    extra?: { trackingNumber?: string; depositForfeited?: boolean }
  ) => { ok: boolean; error?: string };

  // Review actions
  submitReview: (
    rev: Omit<
      Review,
      "id" | "status" | "isVerifiedBuyer" | "isFeatured" | "createdAt"
    >
  ) => void;
  updateReview: (id: string, patch: Partial<Review>) => void;
  deleteReview: (id: string) => void;

  // Course actions
  submitCourseRegistration: (
    reg: Omit<
      CourseRegistration,
      "id" | "registrationNumber" | "status" | "createdAt"
    >
  ) => CourseRegistration;
  updateCourseRegistrationStatus: (
    id: string,
    status: RegistrationStatus
  ) => void;
  updateCourseInfo: (patch: Partial<CourseInfo>) => void;

  // Admin Auth actions
  loginAdmin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;

  // Admin CRUD actions
  upsertProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  addSubSection: (categoryId: string, name: string) => void;
  deleteSubSection: (id: string) => void;
  upsertDiscount: (discount: Discount) => void;
  deleteDiscount: (id: string) => void;
  upsertCoupon: (coupon: Coupon) => void;
  deleteCoupon: (id: string) => void;
  updateShippingZone: (id: string, patch: Partial<ShippingZone>) => void;
  adjustCustomerPoints: (delta: number, note: string) => void;
  updateSettings: (patch: Partial<StoreSettings>) => void;
  updatePage: (slug: string, patch: Partial<CmsPage>) => void;
  updateHeroSlide: (id: string, patch: Partial<HeroSlide>) => void;
  resetDemoData: () => void;
}

export const useAppStore = create<AppState>()((set, get) => ({
  hydratedFromServer: false,

  hydrateFromServer: async () => {
    try {
      const res = await fetch("/api/bootstrap", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      set((state) => ({
        hydratedFromServer: true,
        categories: data.categories?.length ? data.categories : state.categories,
        subSections: data.subSections ?? state.subSections,
        optionPresets: data.optionPresets?.length
          ? data.optionPresets
          : state.optionPresets,
        products: data.products ?? state.products,
        heroSlides: data.heroSlides?.length ? data.heroSlides : state.heroSlides,
        discounts: data.discounts ?? state.discounts,
        coupons: data.coupons ?? state.coupons,
        shippingZones: data.shippingZones?.length
          ? data.shippingZones
          : state.shippingZones,
        settings: data.settings ? { ...state.settings, ...data.settings } : state.settings,
        reviews: data.reviews ?? state.reviews,
        course: data.course ? { ...state.course, ...data.course } : state.course,
        pages: data.pages?.length ? data.pages : state.pages,
        faqs: data.faqs?.length ? data.faqs : state.faqs,
        isCustomerLoggedIn: Boolean(data.isCustomerLoggedIn),
        customer: data.customer ?? state.customer,
        wishlist: data.isCustomerLoggedIn ? data.wishlist ?? [] : state.wishlist,
        loyaltyTransactions: data.loyaltyTransactions ?? [],
        orders: data.orders ?? [],
        courseRegistrations: data.courseRegistrations ?? [],
        isAdminLoggedIn: Boolean(data.isAdminLoggedIn),
      }));
    } catch {
      set({ hydratedFromServer: true });
    }
  },

  categories: INITIAL_CATEGORIES,
  subSections: INITIAL_SUBSECTIONS,
  optionPresets: INITIAL_OPTION_PRESETS,
  products: INITIAL_PRODUCTS,
  heroSlides: INITIAL_HERO_SLIDES,
  discounts: INITIAL_DISCOUNTS,
  coupons: INITIAL_COUPONS,
  shippingZones: INITIAL_SHIPPING_ZONES,
  settings: INITIAL_SETTINGS,
  orders: [],
  nextOrderSeq: 1001,
  reviews: INITIAL_REVIEWS,
  course: INITIAL_COURSE,
  courseRegistrations: [],
  nextCourseSeq: 1001,
  pages: INITIAL_PAGES,
  faqs: INITIAL_FAQS,

  isCustomerLoggedIn: false,
  customer: INITIAL_CUSTOMER,
  loyaltyTransactions: [],
  wishlist: [],

  isAdminLoggedIn: false,

  loginCustomer: () => {
    void signIn("google", { callbackUrl: "/account" });
  },
  logoutCustomer: () => {
    void signOut({ callbackUrl: "/" });
  },

  toggleWishlist: (productId) => {
    const loggedIn = get().isCustomerLoggedIn;
    set((state) => ({
      wishlist: state.wishlist.includes(productId)
        ? state.wishlist.filter((id) => id !== productId)
        : [...state.wishlist, productId],
    }));
    if (loggedIn) void postAccountAction("toggleWishlist", { productId });
  },

  addAddress: (addr) => {
    const loggedIn = get().isCustomerLoggedIn;
    const id = `addr-${Date.now()}`;
    set((state) => {
      const addresses = addr.isDefault
        ? state.customer.addresses.map((a) => ({ ...a, isDefault: false }))
        : state.customer.addresses;
      return {
        customer: {
          ...state.customer,
          addresses: [...addresses, { ...addr, id }],
        },
      };
    });
    if (loggedIn) {
      void postAccountAction("addAddress", addr).then(() =>
        get().hydrateFromServer()
      );
    }
  },

  deleteAddress: (id) => {
    const loggedIn = get().isCustomerLoggedIn;
    set((state) => ({
      customer: {
        ...state.customer,
        addresses: state.customer.addresses.filter((a) => a.id !== id),
      },
    }));
    if (loggedIn) void postAccountAction("deleteAddress", { id });
  },

  setDefaultAddress: (id) =>
    set((state) => ({
      customer: {
        ...state.customer,
        addresses: state.customer.addresses.map((a) => ({
          ...a,
          isDefault: a.id === id,
        })),
      },
    })),

  placeOrder: (payload) => {
    const state = get();
    const seq = state.nextOrderSeq;
    const orderNumber = `KORO-${seq}`;
    const now = new Date().toISOString();
    const newOrder: Order = {
      ...payload,
      id: `ord-${seq}`,
      orderNumber,
      createdAt: now,
      history: [
        {
          id: `h-${Date.now()}`,
          toStatus: payload.status,
          actor: "دينا عمر (أوردر يدوي)",
          createdAt: now,
        },
      ],
    };
    set({
      orders: [newOrder, ...state.orders],
      nextOrderSeq: seq + 1,
    });
    void postAdminAction("createManualOrder", payload).then(() =>
      get().hydrateFromServer()
    );
    return newOrder;
  },

  transitionOrderStatus: (orderId, toStatus, note, extra) => {
    const state = get();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "الطلب غير موجود." };
    const allowed = ALLOWED_TRANSITIONS[order.status];
    if (!allowed.includes(toStatus)) {
      return { ok: false, error: "هذا الانتقال غير مسموح به." };
    }
    const now = new Date().toISOString();
    set({
      orders: state.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: toStatus,
              trackingNumber: extra?.trackingNumber ?? o.trackingNumber,
              history: [
                ...o.history,
                {
                  id: `h-${Date.now()}`,
                  fromStatus: o.status,
                  toStatus,
                  note,
                  actor: "دينا عمر",
                  createdAt: now,
                },
              ],
            }
          : o
      ),
    });
    void postAdminAction("transitionOrderStatus", {
      orderId,
      toStatus,
      note,
      ...extra,
    }).then(() => get().hydrateFromServer());
    return { ok: true };
  },

  submitReview: (rev) => {
    void fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: rev.productId,
        authorName: rev.authorName,
        rating: rev.rating,
        comment: rev.comment,
      }),
    });
  },

  updateReview: (id, patch) => {
    set((state) => ({
      reviews: state.reviews.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
    void postAdminAction("updateReview", { id, patch });
  },

  deleteReview: (id) => {
    set((state) => ({
      reviews: state.reviews.filter((r) => r.id !== id),
    }));
    void postAdminAction("deleteReview", { id });
  },

  submitCourseRegistration: (reg) => {
    const seq = get().nextCourseSeq;
    const created: CourseRegistration = {
      ...reg,
      id: `reg-${seq}`,
      registrationNumber: `CLS-${seq}`,
      status: "PENDING_DEPOSIT_REVIEW",
      createdAt: new Date().toISOString(),
    };
    set((s) => ({
      courseRegistrations: [created, ...s.courseRegistrations],
      nextCourseSeq: seq + 1,
    }));
    return created;
  },

  updateCourseRegistrationStatus: (id, status) => {
    set((state) => ({
      courseRegistrations: state.courseRegistrations.map((r) =>
        r.id === id ? { ...r, status } : r
      ),
    }));
    void postAdminAction("updateCourseRegistrationStatus", { id, status });
  },

  updateCourseInfo: (patch) =>
    set((state) => ({ course: { ...state.course, ...patch } })),

  loginAdmin: async (email, password) => {
    const res = await fetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      set({ isAdminLoggedIn: true });
      await get().hydrateFromServer();
      return { ok: true };
    }
    return { ok: false, error: data.error ?? "بيانات الدخول غير صحيحة." };
  },

  logoutAdmin: async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    set({ isAdminLoggedIn: false, orders: [], courseRegistrations: [] });
  },

  upsertProduct: (product) => {
    set((state) => {
      const exists = state.products.some((p) => p.id === product.id);
      return {
        products: exists
          ? state.products.map((p) => (p.id === product.id ? product : p))
          : [product, ...state.products],
      };
    });
    void postAdminAction("upsertProduct", product).then(() =>
      get().hydrateFromServer()
    );
  },

  deleteProduct: (id) => {
    set((state) => ({
      products: state.products.filter((p) => p.id !== id),
    }));
    void postAdminAction("deleteProduct", { id });
  },

  addSubSection: (categoryId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = `sub-${Date.now()}`;
    set((state) => ({
      subSections: [
        ...state.subSections,
        {
          id,
          categoryId,
          name: trimmed,
          slug: `sub-${Date.now().toString().slice(-5)}`,
          sortOrder: state.subSections.length + 1,
        },
      ],
    }));
    void postAdminAction("addSubSection", { categoryId, name: trimmed }).then(
      () => get().hydrateFromServer()
    );
  },

  deleteSubSection: (id) => {
    set((state) => ({
      subSections: state.subSections.filter((s) => s.id !== id),
      products: state.products.map((p) =>
        p.subSectionId === id ? { ...p, subSectionId: undefined } : p
      ),
    }));
    void postAdminAction("deleteSubSection", { id });
  },

  upsertDiscount: (discount) => {
    set((state) => {
      const exists = state.discounts.some((d) => d.id === discount.id);
      return {
        discounts: exists
          ? state.discounts.map((d) => (d.id === discount.id ? discount : d))
          : [discount, ...state.discounts],
      };
    });
    void postAdminAction("upsertDiscount", discount).then(() =>
      get().hydrateFromServer()
    );
  },

  deleteDiscount: (id) => {
    set((state) => ({
      discounts: state.discounts.filter((d) => d.id !== id),
    }));
    void postAdminAction("deleteDiscount", { id });
  },

  upsertCoupon: (coupon) => {
    set((state) => {
      const exists = state.coupons.some((c) => c.id === coupon.id);
      return {
        coupons: exists
          ? state.coupons.map((c) => (c.id === coupon.id ? coupon : c))
          : [coupon, ...state.coupons],
      };
    });
    void postAdminAction("upsertCoupon", coupon).then(() =>
      get().hydrateFromServer()
    );
  },

  deleteCoupon: (id) => {
    set((state) => ({
      coupons: state.coupons.filter((c) => c.id !== id),
    }));
    void postAdminAction("deleteCoupon", { id });
  },

  updateShippingZone: (id, patch) => {
    set((state) => ({
      shippingZones: state.shippingZones.map((z) =>
        z.id === id ? { ...z, ...patch } : z
      ),
    }));
    void postAdminAction("updateShippingZone", { id, patch });
  },

  adjustCustomerPoints: (delta, note) => {
    const userId = get().customer.id;
    set((state) => {
      const newBal = Math.max(0, state.customer.pointsBalance + delta);
      return {
        customer: { ...state.customer, pointsBalance: newBal },
        loyaltyTransactions: [
          {
            id: `ltx-${Date.now()}`,
            userId: state.customer.id,
            type: "ADJUSTMENT",
            points: delta,
            balanceAfter: newBal,
            note: note || "تعديل يدوي من لوحة التحكم",
            createdAt: new Date().toISOString(),
          },
          ...state.loyaltyTransactions,
        ],
      };
    });
    void postAdminAction("adjustCustomerPoints", { userId, delta, note }).then(
      () => get().hydrateFromServer()
    );
  },

  updateSettings: (patch) => {
    set((state) => ({ settings: { ...state.settings, ...patch } }));
    void postAdminAction("updateSettings", patch);
  },

  updatePage: (slug, patch) => {
    set((state) => ({
      pages: state.pages.map((p) =>
        p.slug === slug
          ? {
              ...p,
              ...patch,
              version: p.kind === "POLICY" ? p.version + 1 : p.version,
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
    void postAdminAction("updatePage", { slug, patch });
  },

  updateHeroSlide: (id, patch) => {
    set((state) => ({
      heroSlides: state.heroSlides.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    }));
    void postAdminAction("updateHeroSlide", { id, patch });
  },

  resetDemoData: () => {
    void get().hydrateFromServer();
  },
}));
