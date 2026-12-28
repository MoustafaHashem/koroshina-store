"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { formatArabicDate, formatEGP, toArabicDigits } from "@/lib/format";

export default function AdminLoyaltyPage() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const customer = useAppStore((s) => s.customer);
  const loyaltyTx = useAppStore((s) => s.loyaltyTransactions);
  const adjustCustomerPoints = useAppStore((s) => s.adjustCustomerPoints);

  const [delta, setDelta] = useState("50");
  const [note, setNote] = useState("");

  const handleAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(delta);
    if (!num) return;
    adjustCustomerPoints(num, note.trim() || "تعديل يدوي من الإدارة");
    setNote("");
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-ink">نظام نقاط الولاء</h1>

      <section className="grid gap-4 rounded-3xl border border-border bg-surface p-5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">
            نسبة كسب النقاط من الفاتورة (٪)
          </label>
          <input
            type="number"
            min={0}
            max={50}
            value={settings.loyaltyEarnPercent}
            onChange={(e) =>
              updateSettings({ loyaltyEarnPercent: Number(e.target.value) || 0 })
            }
            className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm font-bold"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">
            قيمة النقطة الواحدة (بالقرش — 100 = 1 ج.م)
          </label>
          <input
            type="number"
            min={10}
            value={settings.pointValuePiasters}
            onChange={(e) =>
              updateSettings({
                pointValuePiasters: Number(e.target.value) || 100,
              })
            }
            className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm font-bold"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">
            أقصى نسبة استبدال من الطلب (٪)
          </label>
          <input
            type="number"
            min={10}
            max={100}
            value={settings.maxRedeemPercent}
            onChange={(e) =>
              updateSettings({ maxRedeemPercent: Number(e.target.value) || 100 })
            }
            className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm font-bold"
          />
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-gold" />
            <div>
              <h2 className="text-base font-extrabold text-ink">
                رصيد العميلة: {customer.name}
              </h2>
              <p className="text-xs text-muted">{customer.email}</p>
            </div>
          </div>
          <div className="text-end">
            <div className="text-xl font-extrabold text-purple">
              {toArabicDigits(customer.pointsBalance)} نقطة
            </div>
            <div className="text-xs text-muted">
              = {formatEGP(customer.pointsBalance * settings.pointValuePiasters)}
            </div>
          </div>
        </div>

        <form onSubmit={handleAdjust} className="mt-4 flex flex-wrap gap-2">
          <input
            type="number"
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
            placeholder="+50 أو -20"
            className="w-28 rounded-xl border border-border bg-cream px-3 py-2 text-sm font-bold"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="سبب التعديل (مثال: تعويض أو هدية)"
            className="flex-1 rounded-xl border border-border bg-cream px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-purple px-5 py-2 text-xs font-extrabold text-white"
          >
            تعديل الرصيد
          </button>
        </form>

        <div className="mt-5 space-y-2">
          {loyaltyTx.map((tx) => (
            <div
              key={tx.id}
              className="flex items-center justify-between rounded-xl bg-cream/60 px-3.5 py-2.5 text-xs"
            >
              <div>
                <div className="font-bold text-ink">{tx.note}</div>
                <div className="text-muted">{formatArabicDate(tx.createdAt)}</div>
              </div>
              <span
                className={
                  tx.points >= 0
                    ? "font-extrabold text-emerald-700"
                    : "font-extrabold text-rose-700"
                }
              >
                {tx.points >= 0 ? "+" : ""}
                {toArabicDigits(tx.points)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
