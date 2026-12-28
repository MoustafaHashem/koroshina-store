"use client";

import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  DollarSign,
  Package,
  ShoppingBag,
  Star,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { ORDER_STATUS_META } from "@/lib/status";
import { cn, formatArabicDate, formatEGP, toArabicDigits } from "@/lib/format";

export default function AdminOverviewPage() {
  const orders = useAppStore((s) => s.orders);
  const products = useAppStore((s) => s.products);
  const reviews = useAppStore((s) => s.reviews);
  const courseRegs = useAppStore((s) => s.courseRegistrations);

  const pendingOrders = orders.filter(
    (o) => o.status === "PENDING_DEPOSIT_REVIEW"
  );
  const totalSales = orders
    .filter(
      (o) =>
        !["DEPOSIT_REJECTED", "CANCELLED", "REFUSED_DELIVERY", "RETURNED"].includes(
          o.status
        )
    )
    .reduce((acc, o) => acc + o.total, 0);
  const pendingReviews = reviews.filter((r) => r.status === "PENDING");
  const pendingRegs = courseRegs.filter(
    (r) => r.status === "PENDING_DEPOSIT_REVIEW"
  );

  const stats = [
    {
      label: "طلبات بانتظار مراجعة العربون",
      value: toArabicDigits(pendingOrders.length),
      icon: AlertCircle,
      accent: "bg-amber-100 text-amber-800",
      href: "/admin/orders",
    },
    {
      label: "إجمالي المبيعات النشطة",
      value: formatEGP(totalSales),
      icon: DollarSign,
      accent: "bg-emerald-100 text-emerald-800",
      href: "/admin/orders",
    },
    {
      label: "إجمالي الطلبات",
      value: toArabicDigits(orders.length),
      icon: ShoppingBag,
      accent: "bg-purple/10 text-purple",
      href: "/admin/orders",
    },
    {
      label: "تقييمات وحجوزات قيد المراجعة",
      value: toArabicDigits(pendingReviews.length + pendingRegs.length),
      icon: Star,
      accent: "bg-gold-light text-plum",
      href: "/admin/reviews",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">أهلاً يا دينا 💜</h1>
          <p className="text-xs text-muted">
            ملخص سريع لحالة المتجر اليوم — {toArabicDigits(products.length)} منتج
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/orders?new=1"
            className="rounded-xl bg-purple px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-plum"
          >
            + أوردر يدوي
          </Link>
          <Link
            href="/admin/products"
            className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-extrabold text-ink hover:border-purple"
          >
            + منتج جديد
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.label}
              href={s.href}
              className="rounded-2xl border border-border bg-surface p-4 shadow-2xs transition hover:border-purple/50"
            >
              <div
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-xl",
                  s.accent
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="mt-3 text-xl font-extrabold text-ink">
                {s.value}
              </div>
              <div className="mt-0.5 text-xs font-semibold text-muted">
                {s.label}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Latest Orders */}
      <div className="rounded-3xl border border-border bg-surface p-5 shadow-2xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-ink">أحدث الطلبات</h2>
          <Link
            href="/admin/orders"
            className="text-xs font-bold text-purple hover:underline"
          >
            عرض الكل
          </Link>
        </div>
        <div className="space-y-2.5">
          {orders.slice(0, 5).map((o) => (
            <Link
              key={o.id}
              href={`/admin/orders?selected=${o.id}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-cream/50 p-3.5 transition hover:border-purple/40"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-plum" dir="ltr">
                    {o.orderNumber}
                  </span>
                  <span className="text-sm font-bold text-ink">
                    {o.customerName}
                  </span>
                </div>
                <div className="text-xs text-muted">
                  {o.governorate} • {formatArabicDate(o.createdAt)}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-extrabold text-purple">
                  {formatEGP(o.total)}
                </span>
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                    ORDER_STATUS_META[o.status].bg,
                    ORDER_STATUS_META[o.status].color
                  )}
                >
                  {ORDER_STATUS_META[o.status].label}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Quick cards */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/admin/products"
          className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 hover:border-purple"
        >
          <Package className="h-6 w-6 text-purple" />
          <div>
            <div className="text-sm font-extrabold text-ink">إدارة الكتالوج</div>
            <div className="text-xs text-muted">
              تعديل الأسعار، مدة التنفيذ، تكلفة الخامات، والمخزون الجاهز
            </div>
          </div>
        </Link>
        <Link
          href="/admin/reviews"
          className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 hover:border-purple"
        >
          <BookOpen className="h-6 w-6 text-gold" />
          <div>
            <div className="text-sm font-extrabold text-ink">
              حجوزات Koroshina Classes ({toArabicDigits(courseRegs.length)})
            </div>
            <div className="text-xs text-muted">
              مراجعة إيصالات الحجز وتأكيد المقاعد
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
