"use client";

import { BadgeCheck, Check, Star, Trash2, X } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { REGISTRATION_STATUS_META } from "@/lib/status";
import { cn, formatArabicDate, formatEGP, toArabicDigits } from "@/lib/format";

export default function AdminReviewsClassesPage() {
  const reviews = useAppStore((s) => s.reviews);
  const updateReview = useAppStore((s) => s.updateReview);
  const deleteReview = useAppStore((s) => s.deleteReview);
  const regs = useAppStore((s) => s.courseRegistrations);
  const updateRegStatus = useAppStore((s) => s.updateCourseRegistrationStatus);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-ink">
        التقييمات وحجوزات الكورس
      </h1>

      {/* Reviews Moderation */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-base font-extrabold text-ink">
          آراء وتقييمات العملاء ({toArabicDigits(reviews.length)})
        </h2>
        <div className="space-y-3">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-border bg-cream/50 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-ink">
                    {r.authorName}
                  </span>
                  <div className="flex gap-0.5 text-gold">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-gold" />
                    ))}
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      r.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : r.status === "PENDING"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800"
                    )}
                  >
                    {r.status === "APPROVED"
                      ? "منشور"
                      : r.status === "PENDING"
                      ? "قيد المراجعة"
                      : "مرفوض"}
                  </span>
                </div>
                <span className="text-[11px] text-muted">
                  {formatArabicDate(r.createdAt)}
                </span>
              </div>

              <p className="mt-2 text-sm text-ink">{r.comment}</p>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {r.status !== "APPROVED" && (
                  <button
                    type="button"
                    onClick={() => updateReview(r.id, { status: "APPROVED" })}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                  >
                    <Check className="h-3.5 w-3.5" />
                    قبول ونشر
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    updateReview(r.id, { isVerifiedBuyer: !r.isVerifiedBuyer })
                  }
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-bold",
                    r.isVerifiedBuyer
                      ? "border-gold bg-gold-light text-plum"
                      : "border-border bg-surface text-muted"
                  )}
                >
                  <BadgeCheck className="h-3.5 w-3.5" />
                  مشتري موثّق
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateReview(r.id, { isFeatured: !r.isFeatured })
                  }
                  className={cn(
                    "rounded-lg border px-3 py-1.5 font-bold",
                    r.isFeatured
                      ? "border-purple bg-purple/10 text-purple"
                      : "border-border bg-surface text-muted"
                  )}
                >
                  عرض في الرئيسية
                </button>
                <button
                  type="button"
                  onClick={() => deleteReview(r.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 font-bold text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Course Registrations */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-base font-extrabold text-ink">
          حجوزات Koroshina Classes ({toArabicDigits(regs.length)})
        </h2>
        <div className="space-y-3">
          {regs.map((reg) => (
            <div
              key={reg.id}
              className="rounded-2xl border border-border bg-cream/50 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-extrabold text-plum" dir="ltr">
                    {reg.registrationNumber}
                  </span>
                  <span className="ms-2 text-sm font-bold text-ink">
                    {reg.name}
                  </span>
                  <span className="ms-2 text-xs text-muted" dir="ltr">
                    ({reg.phone})
                  </span>
                </div>
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                    REGISTRATION_STATUS_META[reg.status].bg,
                    REGISTRATION_STATUS_META[reg.status].color
                  )}
                >
                  {REGISTRATION_STATUS_META[reg.status].label}
                </span>
              </div>

              <div className="mt-2 text-xs text-muted">
                الدفعة: {reg.preferredStart} • العربون:{" "}
                {formatEGP(reg.depositSnapshot)} ({reg.paymentChannel})
              </div>

              {reg.receiptDataUrl && (
                <img
                  src={reg.receiptDataUrl}
                  alt="إيصال حجز الكورس"
                  className="mt-2 h-28 rounded-xl border border-border object-cover"
                />
              )}

              <div className="mt-3 flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => updateRegStatus(reg.id, "CONFIRMED")}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  تأكيد المقعد
                </button>
                <button
                  type="button"
                  onClick={() => updateRegStatus(reg.id, "REJECTED")}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 font-bold text-rose-700"
                >
                  <X className="h-3.5 w-3.5" />
                  رفض
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
