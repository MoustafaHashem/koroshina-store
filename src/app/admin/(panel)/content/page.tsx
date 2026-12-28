"use client";

import { useState } from "react";
import { useAppStore } from "@/stores/app-store";

export default function AdminContentPage() {
  const heroSlides = useAppStore((s) => s.heroSlides);
  const updateHeroSlide = useAppStore((s) => s.updateHeroSlide);
  const pages = useAppStore((s) => s.pages);
  const updatePage = useAppStore((s) => s.updatePage);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [selectedSlug, setSelectedSlug] = useState(pages[0]?.slug ?? "about");
  const currentPage = pages.find((p) => p.slug === selectedSlug);
  const [savedMsg, setSavedMsg] = useState(false);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-ink">
        إدارة المحتوى والسياسات
      </h1>

      {/* Classes Visibility Toggles */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="text-base font-extrabold text-ink">
          التحكم في ظهور Koroshina Classes
        </h2>
        <div className="mt-3 flex flex-wrap gap-6 text-sm font-bold">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.classesPageVisible}
              onChange={(e) =>
                updateSettings({ classesPageVisible: e.target.checked })
              }
              className="h-4 w-4 accent-purple"
            />
            إظهار صفحة الكورس (/classes)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.classesBannerVisible}
              onChange={(e) =>
                updateSettings({ classesBannerVisible: e.target.checked })
              }
              className="h-4 w-4 accent-purple"
            />
            إظهار بانر الكورس في الصفحة الرئيسية
          </label>
        </div>
      </section>

      {/* Hero Slides */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-base font-extrabold text-ink">
          شرائح الـ Hero Slider
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {heroSlides.map((s) => (
            <div
              key={s.id}
              className="space-y-2 rounded-2xl border border-border bg-cream/50 p-3.5"
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span dir="ltr">{s.imagePath}</span>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={s.isActive}
                    onChange={(e) =>
                      updateHeroSlide(s.id, { isActive: e.target.checked })
                    }
                    className="accent-purple"
                  />
                  نشط
                </label>
              </div>
              <input
                value={s.title}
                onChange={(e) =>
                  updateHeroSlide(s.id, { title: e.target.value })
                }
                className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-sm font-bold"
              />
              <input
                value={s.subtitle}
                onChange={(e) =>
                  updateHeroSlide(s.id, { subtitle: e.target.value })
                }
                className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Static & Policy Pages Editor */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-ink">
            الصفحات الثابتة والسياسات
          </h2>
          <select
            value={selectedSlug}
            onChange={(e) => {
              setSelectedSlug(e.target.value);
              setSavedMsg(false);
            }}
            className="rounded-xl border border-border bg-cream px-3 py-2 text-xs font-bold"
          >
            {pages.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.title} ({p.kind === "POLICY" ? `سياسة v${p.version}` : "صفحة"})
              </option>
            ))}
          </select>
        </div>

        {currentPage && (
          <div className="mt-4 space-y-3">
            <input
              value={currentPage.title}
              onChange={(e) => {
                updatePage(currentPage.slug, { title: e.target.value });
                setSavedMsg(true);
              }}
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2 text-sm font-bold"
            />
            <textarea
              rows={7}
              value={currentPage.content}
              onChange={(e) => {
                updatePage(currentPage.slug, { content: e.target.value });
                setSavedMsg(true);
              }}
              className="w-full rounded-xl border border-border bg-cream p-3.5 text-sm leading-relaxed"
            />
            {savedMsg && (
              <p className="text-xs font-bold text-emerald-700">
                تم حفظ التعديل تلقائياً وتحديث الصفحة في المتجر ✓
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
