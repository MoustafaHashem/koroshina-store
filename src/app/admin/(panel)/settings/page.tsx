"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useAppStore } from "@/stores/app-store";

export default function AdminSettingsPage() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const resetDemoData = useAppStore((s) => s.resetDemoData);
  const [saved, setSaved] = useState(false);

  const setField = <K extends keyof typeof settings>(
    key: K,
    value: (typeof settings)[K]
  ) => {
    updateSettings({ [key]: value });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-ink">إعدادات المتجر</h1>
        {saved && (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            تم الحفظ تلقائياً ✓
          </span>
        )}
      </div>

      {/* Payment & Contact */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-4 text-base font-extrabold text-ink">
          بيانات الدفع والتواصل
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              عنوان InstaPay
            </label>
            <input
              dir="ltr"
              value={settings.instapayHandle}
              onChange={(e) => setField("instapayHandle", e.target.value)}
              className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-end text-sm font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              اسم صاحب حساب InstaPay
            </label>
            <input
              value={settings.instapayAccountName}
              onChange={(e) => setField("instapayAccountName", e.target.value)}
              className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              رقم Vodafone Cash / المحفظة
            </label>
            <input
              dir="ltr"
              value={settings.walletNumber}
              onChange={(e) => setField("walletNumber", e.target.value)}
              className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-end text-sm font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              رقم الواتساب
            </label>
            <input
              dir="ltr"
              value={settings.whatsappNumber}
              onChange={(e) => setField("whatsappNumber", e.target.value)}
              className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-end text-sm font-bold"
            />
          </div>
        </div>
      </section>

      {/* Default Materials Cost & Pause Store */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-4 text-base font-extrabold text-ink">
          العربون وإيقاف المتجر مؤقتاً
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              تكلفة الخامات الافتراضية للعربون (ج.م)
            </label>
            <input
              type="number"
              value={Math.round(settings.defaultMaterialsCostValue / 100)}
              onChange={(e) =>
                setField(
                  "defaultMaterialsCostValue",
                  (Number(e.target.value) || 0) * 100
                )
              }
              className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm font-bold"
            />
          </div>
          <div className="flex flex-col justify-center">
            <label className="flex items-center gap-2 text-sm font-extrabold text-rose-700">
              <input
                type="checkbox"
                checked={settings.storePaused}
                onChange={(e) => setField("storePaused", e.target.checked)}
                className="h-4 w-4 accent-rose-600"
              />
              إيقاف استقبال الطلبات مؤقتاً (Pause Store)
            </label>
            <input
              value={settings.pauseMessage}
              onChange={(e) => setField("pauseMessage", e.target.value)}
              className="mt-2 w-full rounded-xl border border-border bg-cream px-3 py-2 text-xs"
            />
          </div>
        </div>
      </section>

      {/* Analytics IDs */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-4 text-base font-extrabold text-ink">
          التتبع والإعلانات (GA4 &amp; Meta Pixel)
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            dir="ltr"
            value={settings.ga4Id}
            onChange={(e) => setField("ga4Id", e.target.value)}
            placeholder="GA4 Measurement ID (G-XXXXXXXXXX)"
            className="rounded-xl border border-border bg-cream px-3 py-2 text-end text-sm"
          />
          <input
            dir="ltr"
            value={settings.metaPixelId}
            onChange={(e) => setField("metaPixelId", e.target.value)}
            placeholder="Meta Pixel ID"
            className="rounded-xl border border-border bg-cream px-3 py-2 text-end text-sm"
          />
        </div>
      </section>

      {/* Reset Demo Data */}
      <section className="flex items-center justify-between rounded-3xl border border-border bg-cream-dark/60 p-5">
        <div>
          <div className="text-sm font-extrabold text-ink">
            إعادة تعيين بيانات المعاينة (Phase 1)
          </div>
          <div className="text-xs text-muted">
            استرجاع المنتجات والطلبات والإعدادات الافتراضية للتجربة من جديد
          </div>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-purple/30 bg-surface px-4 py-2 text-xs font-bold text-purple hover:bg-purple hover:text-white"
        >
          <RotateCcw className="h-4 w-4" />
          إعادة تعيين
        </button>
      </section>
    </div>
  );
}
