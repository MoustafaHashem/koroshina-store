"use client";

import { create } from "zustand";
import { signIn, signOut } from "next-auth/react";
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
  OrderSource,
  OrderStatus,
  PaymentChannel,
  PaymentPlan,
  Product,
  RegistrationStatus,
  Review,
  ShippingZone,
  StoreSettings,
  SubSection,
} from "@/types/domain";

const EMPTY_SETTINGS: StoreSettings = {
  instapayHandle: "",
  instapayAccountName: "",
  walletNumber: "",
  walletType: "Vodafone Cash",
  walletAccountName: "",
  whatsappNumber: "",
  phone: "",
  email: "",
  facebookUrl: "",
  instagramUrl: "",
  tiktokUrl: "",
  workshopAddress: "",
  responseHours: "",
  courierName: "",
  freeShippingThreshold: null,
  defaultMaterialsCostType: "FIXED",
  defaultMaterialsCostValue: 0,
  loyaltyEarnPercent: 10,
  pointValuePiasters: 100,
  maxRedeemPercent: 100,
  classesPageVisible: true,
  classesBannerVisible: true,
  storePaused: false,
  pauseMessage: "",
  pendingOrderAutoCancelHours: null,
  ga4Id: "",
  metaPixelId: "",
};

const EMPTY_COURSE: CourseInfo = {
  title: "Koroshina Classes",
  subtitle: "",
  badge: "",
  shortDescription: "",
  learnPoints: [],
  featureChips: [],
  audience: "",
  mode: "",
  location: "",
  sessionsInfo: "",
  startDates: [],
  seatsTotal: 0,
  seatsBooked: 0,
  price: 0,
  depositAmount: 0,
  bookDetails: "",
  coverPath: "/images/classes/course-cover.jpeg",
  isOpen: false,
};

const EMPTY_CUSTOMER: CustomerUser = {
  id: "",
  name: "",
  email: "",
  phone: "",
  pointsBalance: 0,
  addresses: [],
};

async function postAdminAction(
  action: string,
  payload: unknown
): Promise<{ ok: boolean; error?: string; data?: Record<string, unknown> }> {
  try {
    const res = await fetch("/api/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error ?? "تعذر تنفيذ العملية." };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "تعذر الاتصال بالخادم." };
  }
}

async function postAccountAction(action: string, payload: unknown) {
  try {
    const res = await fetch("/api/account/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface ManualOrderInput {
  source: OrderSource;
  customerName: string;
  phone: string;
  governorate: string;
  area?: string;
  addressLine: string;
  customerNotes?: string;
  paymentChannel: PaymentChannel;
  paymentPlan: PaymentPlan;
  couponCode?: string;
  initialStatus?: "PENDING_DEPOSIT_REVIEW" | "CONFIRMED";
  items: Array<{
    key?: string;
    productId: string;
    colorOptionId?: string;
    sizeOptionId?: string;
    quantity: number;
    customName?: string;
    notes?: string;
  }>;
}

interface AppState {
  hydratedFromServer: boolean;
  hydrateFromServer: () => Promise<void>;

  // Data (100% from Neon DB via /api/bootstrap — zero mock fallback)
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
  reviews: Review[];
  course: CourseInfo;
  courseRegistrations: CourseRegistration[];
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

  // Order actions (server-backed)
  createManualOrder: (
    input: ManualOrderInput
  ) => Promise<{ ok: boolean; id?: string; orderNumber?: string; error?: string }>;
  transitionOrderStatus: (
    orderId: string,
    toStatus: OrderStatus,
    note?: string,
    extra?: {
      trackingNumber?: string;
      depositForfeited?: boolean;
      restockOnReturn?: boolean;
    }
  ) => Promise<{ ok: boolean; error?: string }>;

  // Review actions
  submitReview: (rev: {
    productId?: string;
    authorName: string;
    rating: number;
    comment: string;
    images?: string[];
    website?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateReview: (id: string, patch: Partial<Review>) => void;
  deleteReview: (id: string) => void;

  // Course actions
  updateCourseRegistrationStatus: (
    id: string,
    status: RegistrationStatus
  ) => void;
  updateCourseInfo: (patch: Partial<CourseInfo>) => void;

  // Admin Auth actions
  loginAdmin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; mustChangePassword?: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;

  // Admin CRUD actions
  upsertProduct: (product: Product) => Promise<{ ok: boolean; error?: string }>;
  deleteProduct: (id: string) => void;
  addSubSection: (categoryId: string, name: string) => void;
  deleteSubSection: (id: string) => void;
  upsertDiscount: (discount: Discount) => void;
  deleteDiscount: (id: string) => void;
  upsertCoupon: (coupon: Coupon) => void;
  deleteCoupon: (id: string) => void;
  updateShippingZone: (id: string, patch: Partial<ShippingZone>) => void;
  adjustCustomerPoints: (delta: number, note: string, userId?: string) => void;
  updateSettings: (patch: Partial<StoreSettings>) => void;
  updatePage: (slug: string, patch: Partial<CmsPage>) => void;
  updateHeroSlide: (id: string, patch: Partial<HeroSlide>) => void;
  reorderHeroSlides: (orderedIds: string[]) => void;
  upsertFaq: (faq: {
    id?: string;
    question: string;
    answer: string;
    sortOrder?: number;
    isActive?: boolean;
  }) => void;
  deleteFaq: (id: string) => void;
}

export const useAppStore = create<AppState>()((set, get) => ({
  hydratedFromServer: false,

  hydrateFromServer: async () => {
    try {
      const res = await fetch("/api/bootstrap", { cache: "no-store" });
      if (!res.ok) {
        set({ hydratedFromServer: true });
        return;
      }
      const data = await res.json();
      set({
        hydratedFromServer: true,
        categories: data.categories ?? [],
        subSections: data.subSections ?? [],
        optionPresets: data.optionPresets ?? [],
        products: data.products ?? [],
        heroSlides: data.heroSlides ?? [],
        discounts: data.discounts ?? [],
        coupons: data.coupons ?? [],
        shippingZones: data.shippingZones ?? [],
        settings: data.settings ? { ...EMPTY_SETTINGS, ...data.settings } : EMPTY_SETTINGS,
        reviews: data.reviews ?? [],
        course: data.course ? { ...EMPTY_COURSE, ...data.course } : EMPTY_COURSE,
        pages: data.pages ?? [],
        faqs: data.faqs ?? [],
        isCustomerLoggedIn: Boolean(data.isCustomerLoggedIn),
        customer: data.customer ?? EMPTY_CUSTOMER,
        wishlist: data.isCustomerLoggedIn ? data.wishlist ?? [] : get().wishlist,
        loyaltyTransactions: data.loyaltyTransactions ?? [],
        orders: data.orders ?? [],
        courseRegistrations: data.courseRegistrations ?? [],
        isAdminLoggedIn: Boolean(data.isAdminLoggedIn),
      });
    } catch {
      set({ hydratedFromServer: true });
    }
  },

  categories: [],
  subSections: [],
  optionPresets: [],
  products: [],
  heroSlides: [],
  discounts: [],
  coupons: [],
  shippingZones: [],
  settings: EMPTY_SETTINGS,
  orders: [],
  reviews: [],
  course: EMPTY_COURSE,
  courseRegistrations: [],
  pages: [],
  faqs: [],

  isCustomerLoggedIn: false,
  customer: EMPTY_CUSTOMER,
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
    if (!loggedIn) return;
    void postAccountAction("addAddress", addr).then(() =>
      get().hydrateFromServer()
    );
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

  setDefaultAddress: (id) => {
    const loggedIn = get().isCustomerLoggedIn;
    set((state) => ({
      customer: {
        ...state.customer,
        addresses: state.customer.addresses.map((a) => ({
          ...a,
          isDefault: a.id === id,
        })),
      },
    }));
    if (loggedIn) void postAccountAction("setDefaultAddress", { id });
  },

  createManualOrder: async (input) => {
    const res = await postAdminAction("createManualOrder", input);
    if (!res.ok) return { ok: false, error: res.error };
    await get().hydrateFromServer();
    return {
      ok: true,
      id: String(res.data?.id ?? ""),
      orderNumber: String(res.data?.orderNumber ?? ""),
    };
  },

  transitionOrderStatus: async (orderId, toStatus, note, extra) => {
    const state = get();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "الطلب غير موجود." };
    const allowed = ALLOWED_TRANSITIONS[order.status];
    if (!allowed.includes(toStatus)) {
      return { ok: false, error: "هذا الانتقال غير مسموح به." };
    }
    const res = await postAdminAction("transitionOrderStatus", {
      orderId,
      toStatus,
      note,
      ...extra,
    });
    if (!res.ok) return { ok: false, error: res.error };
    await get().hydrateFromServer();
    return { ok: true };
  },

  submitReview: async (rev) => {
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rev),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data.error ?? "تعذر إرسال التقييم." };
      return { ok: true };
    } catch {
      return { ok: false, error: "تعذر الاتصال بالخادم." };
    }
  },

  updateReview: (id, patch) => {
    void postAdminAction("updateReview", { id, patch }).then(() =>
      get().hydrateFromServer()
    );
  },

  deleteReview: (id) => {
    set((state) => ({
      reviews: state.reviews.filter((r) => r.id !== id),
    }));
    void postAdminAction("deleteReview", { id });
  },

  updateCourseRegistrationStatus: (id, status) => {
    void postAdminAction("updateCourseRegistrationStatus", { id, status }).then(
      () => get().hydrateFromServer()
    );
  },

  updateCourseInfo: (patch) => {
    set((state) => ({ course: { ...state.course, ...patch } }));
    void postAdminAction("updateCourseInfo", patch).then(() =>
      get().hydrateFromServer()
    );
  },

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
      return { ok: true, mustChangePassword: Boolean(data.mustChangePassword) };
    }
    return { ok: false, error: data.error ?? "بيانات الدخول غير صحيحة." };
  },

  logoutAdmin: async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    set({
      isAdminLoggedIn: false,
      orders: [],
      coupons: [],
      courseRegistrations: [],
    });
  },

  upsertProduct: async (product) => {
    const res = await postAdminAction("upsertProduct", product);
    if (!res.ok) return { ok: false, error: res.error };
    await get().hydrateFromServer();
    return { ok: true };
  },

  deleteProduct: (id) => {
    set((state) => ({
      products: state.products.filter((p) => p.id !== id),
    }));
    void postAdminAction("deleteProduct", { id }).then(() =>
      get().hydrateFromServer()
    );
  },

  addSubSection: (categoryId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    void postAdminAction("addSubSection", { categoryId, name: trimmed }).then(
      () => get().hydrateFromServer()
    );
  },

  deleteSubSection: (id) => {
    void postAdminAction("deleteSubSection", { id }).then(() =>
      get().hydrateFromServer()
    );
  },

  upsertDiscount: (discount) => {
    void postAdminAction("upsertDiscount", discount).then(() =>
      get().hydrateFromServer()
    );
  },

  deleteDiscount: (id) => {
    void postAdminAction("deleteDiscount", { id }).then(() =>
      get().hydrateFromServer()
    );
  },

  upsertCoupon: (coupon) => {
    void postAdminAction("upsertCoupon", coupon).then(() =>
      get().hydrateFromServer()
    );
  },

  deleteCoupon: (id) => {
    void postAdminAction("deleteCoupon", { id }).then(() =>
      get().hydrateFromServer()
    );
  },

  updateShippingZone: (id, patch) => {
    set((state) => ({
      shippingZones: state.shippingZones.map((z) =>
        z.id === id ? { ...z, ...patch } : z
      ),
    }));
    void postAdminAction("updateShippingZone", { id, patch });
  },

  adjustCustomerPoints: (delta, note, userId) => {
    void postAdminAction("adjustCustomerPoints", {
      userId: userId ?? get().customer.id,
      delta,
      note,
    }).then(() => get().hydrateFromServer());
  },

  updateSettings: (patch) => {
    set((state) => ({ settings: { ...state.settings, ...patch } }));
    void postAdminAction("updateSettings", patch);
  },

  updatePage: (slug, patch) => {
    void postAdminAction("updatePage", { slug, patch }).then(() =>
      get().hydrateFromServer()
    );
  },

  updateHeroSlide: (id, patch) => {
    set((state) => ({
      heroSlides: state.heroSlides.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    }));
    void postAdminAction("updateHeroSlide", { id, patch });
  },

  reorderHeroSlides: (orderedIds) => {
    set((state) => {
      const byId = new Map(state.heroSlides.map((s) => [s.id, s]));
      const reordered = orderedIds
        .map((id, idx) => {
          const s = byId.get(id);
          return s ? { ...s, sortOrder: idx + 1 } : null;
        })
        .filter((s): s is HeroSlide => s !== null);
      return { heroSlides: reordered };
    });
    void postAdminAction("reorderHeroSlides", { orderedIds }).then(() =>
      get().hydrateFromServer()
    );
  },

  upsertFaq: (faq) => {
    void postAdminAction("upsertFaq", faq).then(() =>
      get().hydrateFromServer()
    );
  },

  deleteFaq: (id) => {
    set((state) => ({
      faqs: state.faqs.filter((f) => f.id !== id),
    }));
    void postAdminAction("deleteFaq", { id }).then(() =>
      get().hydrateFromServer()
    );
  },
}));
