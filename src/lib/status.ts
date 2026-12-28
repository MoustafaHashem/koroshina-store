import type { OrderStatus, RegistrationStatus } from "@/types/domain";

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; color: string; bg: string; stepIndex: number }
> = {
  PENDING_DEPOSIT_REVIEW: {
    label: "بانتظار مراجعة العربون",
    color: "text-amber-800",
    bg: "bg-amber-100 border-amber-200",
    stepIndex: 0,
  },
  DEPOSIT_REJECTED: {
    label: "العربون مرفوض",
    color: "text-red-800",
    bg: "bg-red-100 border-red-200",
    stepIndex: -1,
  },
  CONFIRMED: {
    label: "مؤكد",
    color: "text-emerald-800",
    bg: "bg-emerald-100 border-emerald-200",
    stepIndex: 1,
  },
  IN_PRODUCTION: {
    label: "قيد التصنيع",
    color: "text-purple-800",
    bg: "bg-purple-100 border-purple-200",
    stepIndex: 2,
  },
  READY_TO_SHIP: {
    label: "جاهز للشحن",
    color: "text-sky-800",
    bg: "bg-sky-100 border-sky-200",
    stepIndex: 3,
  },
  SHIPPED: {
    label: "تم الشحن",
    color: "text-indigo-800",
    bg: "bg-indigo-100 border-indigo-200",
    stepIndex: 4,
  },
  DELIVERED: {
    label: "تم التسليم",
    color: "text-emerald-900",
    bg: "bg-emerald-200/80 border-emerald-300",
    stepIndex: 5,
  },
  CANCELLED: {
    label: "ملغي",
    color: "text-stone-700",
    bg: "bg-stone-200 border-stone-300",
    stepIndex: -1,
  },
  REFUSED_DELIVERY: {
    label: "رفض استلام",
    color: "text-rose-800",
    bg: "bg-rose-100 border-rose-200",
    stepIndex: -1,
  },
  RETURNED: {
    label: "مرتجع",
    color: "text-orange-800",
    bg: "bg-orange-100 border-orange-200",
    stepIndex: -1,
  },
};

export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_DEPOSIT_REVIEW: ["CONFIRMED", "DEPOSIT_REJECTED", "CANCELLED"],
  DEPOSIT_REJECTED: [],
  CONFIRMED: ["IN_PRODUCTION", "READY_TO_SHIP", "CANCELLED"],
  IN_PRODUCTION: ["READY_TO_SHIP", "CANCELLED"],
  READY_TO_SHIP: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "REFUSED_DELIVERY"],
  DELIVERED: ["RETURNED"],
  CANCELLED: [],
  REFUSED_DELIVERY: [],
  RETURNED: [],
};

export const REGISTRATION_STATUS_META: Record<
  RegistrationStatus,
  { label: string; color: string; bg: string }
> = {
  PENDING_DEPOSIT_REVIEW: {
    label: "بانتظار مراجعة العربون",
    color: "text-amber-800",
    bg: "bg-amber-100 border-amber-200",
  },
  CONFIRMED: {
    label: "حجز مؤكد",
    color: "text-emerald-800",
    bg: "bg-emerald-100 border-emerald-200",
  },
  REJECTED: {
    label: "مرفوض",
    color: "text-red-800",
    bg: "bg-red-100 border-red-200",
  },
  CANCELLED: {
    label: "ملغي",
    color: "text-stone-700",
    bg: "bg-stone-200 border-stone-300",
  },
  ATTENDED: {
    label: "تم الحضور",
    color: "text-purple-800",
    bg: "bg-purple-100 border-purple-200",
  },
};

export const DEPOSIT_LEGAL_NOTICE =
  "العربون لا يُرد في حالة إلغاء العميل بعد تأكيد الطلب أو رفض الاستلام، مع عدم الإخلال بحقوقه المقررة في قانون حماية المستهلك.";
