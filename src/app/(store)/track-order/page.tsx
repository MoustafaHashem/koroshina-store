"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, PackageSearch, Search } from "lucide-react";
import { ORDER_STATUS_META } from "@/lib/status";
import {
  cn,
  formatArabicDateTime,
  formatEGP,
} from "@/lib/format";
import type { OrderStatus } from "@/types/domain";

interface TrackedOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  governorate: string;
  remainderCOD: number;
  status: OrderStatus;
  trackingNumber?: string | null;
  createdAt: string;
  history: Array<{ id: string; toStatus: OrderStatus; createdAt: string }>;
}

const TIMELINE_STEPS = [
  "بانتظار مراجعة العربون",
  "مؤكد",
  "قيد التصنيع",
  "جاهز للشحن",
  "تم الشحن",
  "تم التسليم",
];

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(
    searchParams.get("order") ?? ""
  );
  const [phone, setPhone] = useState(searchParams.get("phone") ?? "");
  const [found, setFound] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/track-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, phone }),
      });
      const data = await res.json();
      if (!res.ok || !data.order) {
        setFound(null);
        setError(data.error ?? "لا يوجد طلب بهذه البيانات.");
        return;
      }
      setFound(data.order);
    } catch {
      setError("حدث خطأ أثناء البحث. يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple/10 text-purple">
          <PackageSearch className="h-7 w-7" />
        </div>
        <h1 className="mt-3 text-2xl font-extrabold text-ink">تتبع طلبك</h1>
        <p className="mt-1 text-sm text-muted">
          أدخلي رقم الطلب ورقم الموبايل لمعرفة حالة طلبك لحظة بلحظة
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="mt-6 rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-6"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              رقم الطلب
            </label>
            <input
              required
              dir="ltr"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="KORO-1001"
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-end text-sm font-bold uppercase outline-none focus:border-purple"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              رقم الموبايل
            </label>
            <input
              required
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01098765432"
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-end text-sm outline-none focus:border-purple"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-purple py-3 text-sm font-extrabold text-white transition hover:bg-plum disabled:opacity-60"
        >
          <Search className="h-4 w-4" />
          <span>{loading ? "جاري البحث..." : "بحث عن الطلب"}</span>
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-sm font-bold text-rose-800">
          {error}
        </div>
      )}

      {found && (
        <div className="mt-6 rounded-3xl border border-border bg-surface p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
            <div>
              <div className="text-xs text-muted">رقم الطلب</div>
              <div className="text-lg font-extrabold text-plum" dir="ltr">
                {found.orderNumber}
              </div>
            </div>
            <span
              className={cn(
                "rounded-full border px-3.5 py-1 text-xs font-extrabold",
                ORDER_STATUS_META[found.status].bg,
                ORDER_STATUS_META[found.status].color
              )}
            >
              {ORDER_STATUS_META[found.status].label}
            </span>
          </div>

          {/* Step timeline */}
          {ORDER_STATUS_META[found.status].stepIndex >= 0 && (
            <div className="mt-6 space-y-3">
              {TIMELINE_STEPS.map((label, idx) => {
                const done = idx <= ORDER_STATUS_META[found.status].stepIndex;
                return (
                  <div key={label} className="flex items-center gap-3">
                    <CheckCircle2
                      className={cn(
                        "h-5 w-5 shrink-0",
                        done ? "text-emerald-600" : "text-border"
                      )}
                    />
                    <span
                      className={cn(
                        "text-sm font-bold",
                        done ? "text-ink" : "text-muted/60"
                      )}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Summary (no full street address for privacy) */}
          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-cream p-4 text-xs sm:grid-cols-3">
            <div>
              <div className="text-muted">الاسم</div>
              <div className="mt-0.5 font-bold text-ink">
                {found.customerName.split(" ")[0]}
              </div>
            </div>
            <div>
              <div className="text-muted">المحافظة</div>
              <div className="mt-0.5 font-bold text-ink">{found.governorate}</div>
            </div>
            <div>
              <div className="text-muted">المتبقي عند الاستلام</div>
              <div className="mt-0.5 font-bold text-purple">
                {formatEGP(found.remainderCOD)}
              </div>
            </div>
            {found.trackingNumber && (
              <div className="col-span-2 sm:col-span-3">
                <div className="text-muted">رقم بوليصة الشحن</div>
                <div className="mt-0.5 font-bold text-ink" dir="ltr">
                  {found.trackingNumber}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 text-xs text-muted">
            آخر تحديث:{" "}
            {formatArabicDateTime(
              found.history[found.history.length - 1]?.createdAt ?? found.createdAt
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center text-sm text-muted">جاري التحميل...</div>
      }
    >
      <TrackOrderContent />
    </Suspense>
  );
}
