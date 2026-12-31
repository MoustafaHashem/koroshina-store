"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from "lucide-react";
import { useAppStore } from "@/stores/app-store";

export default function AdminContentPage() {
  const heroSlides = useAppStore((s) => s.heroSlides);
  const updateHeroSlide = useAppStore((s) => s.updateHeroSlide);
  const reorderHeroSlides = useAppStore((s) => s.reorderHeroSlides);
  const pages = useAppStore((s) => s.pages);
  const updatePage = useAppStore((s) => s.updatePage);
  const faqs = useAppStore((s) => s.faqs);
  const upsertFaq = useAppStore((s) => s.upsertFaq);
  const deleteFaq = useAppStore((s) => s.deleteFaq);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [selectedSlug, setSelectedSlug] = useState(pages[0]?.slug ?? "about");
  const currentPage = pages.find((p) => p.slug === selectedSlug);
  const [savedMsg, setSavedMsg] = useState(false);

  const [uploadingSlideId, setUploadingSlideId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [newFaqQuestion, setNewFaqQuestion] = useState("");
  const [newFaqAnswer, setNewFaqAnswer] = useState("");

  const handleHeroImageUpload = async (
    slideId: string,
    file: File | undefined
  ) => {
    if (!file) return;
    setUploadingSlideId(slideId);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "hero");
      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setUploadError(data.error || "تعذر رفع صورة الشريحة.");
      } else {
        updateHeroSlide(slideId, { imagePath: data.url });
      }
    } catch {
      setUploadError("تعذر رفع الصورة. حاولي مرة أخرى.");
    } finally {
      setUploadingSlideId(null);
    }
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= heroSlides.length) return;
    const ids = heroSlides.map((s) => s.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(target, 0, moved);
    reorderHeroSlides(ids);
  };

  const handleAddFaq = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFaqQuestion.trim().length < 2 || newFaqAnswer.trim().length < 2) {
      return;
    }
    upsertFaq({
      question: newFaqQuestion.trim(),
      answer: newFaqAnswer.trim(),
      isActive: true,
    });
    setNewFaqQuestion("");
    setNewFaqAnswer("");
  };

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
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-ink">
            شرائح الـ Hero Slider (رفع صورة وإعادة ترتيب)
          </h2>
          {uploadError && (
            <span className="text-xs font-bold text-red-600">{uploadError}</span>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {heroSlides.map((s, idx) => (
            <div
              key={s.id}
              className="space-y-2.5 rounded-2xl border border-border bg-cream/50 p-3.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveSlide(idx, -1)}
                    className="rounded-lg border border-border bg-surface p-1 text-ink disabled:opacity-35"
                    title="تحريك لأعلى"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === heroSlides.length - 1}
                    onClick={() => handleMoveSlide(idx, 1)}
                    className="rounded-lg border border-border bg-surface p-1 text-ink disabled:opacity-35"
                    title="تحريك لأسفل"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <span className="text-muted">#{idx + 1}</span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-purple/30 bg-purple/10 px-2 py-1 text-[11px] font-bold text-purple">
                    <Upload className="h-3 w-3" />
                    {uploadingSlideId === s.id ? "جاري الرفع..." : "تغيير الصورة"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        void handleHeroImageUpload(s.id, e.target.files?.[0])
                      }
                    />
                  </label>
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
              </div>

              <div className="relative h-28 w-full overflow-hidden rounded-xl border border-border bg-surface">
                <Image
                  src={s.imagePath}
                  alt={s.title || "Hero slide"}
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 100vw, 400px"
                />
              </div>

              <input
                value={s.title}
                onChange={(e) =>
                  updateHeroSlide(s.id, { title: e.target.value })
                }
                placeholder="العنوان الرئيسي"
                className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-sm font-bold"
              />
              <input
                value={s.subtitle}
                onChange={(e) =>
                  updateHeroSlide(s.id, { subtitle: e.target.value })
                }
                placeholder="النص الفرعي"
                className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      </section>

      {/* FAQ CRUD */}
      <section className="rounded-3xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-base font-extrabold text-ink">
          الأسئلة الشائعة (FAQ)
        </h2>

        <form
          onSubmit={handleAddFaq}
          className="mb-4 space-y-2.5 rounded-2xl border border-border bg-cream/50 p-3.5"
        >
          <input
            value={newFaqQuestion}
            onChange={(e) => setNewFaqQuestion(e.target.value)}
            placeholder="السؤال الجديد..."
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm font-bold"
          />
          <textarea
            rows={2}
            value={newFaqAnswer}
            onChange={(e) => setNewFaqAnswer(e.target.value)}
            placeholder="الإجابة..."
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs leading-relaxed"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-purple px-4 py-2 text-xs font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            إضافة سؤال شائع
          </button>
        </form>

        <div className="space-y-2.5">
          {faqs.map((faq) => (
            <div
              key={faq.id}
              className="space-y-2 rounded-2xl border border-border bg-cream/30 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  defaultValue={faq.question}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val && val !== faq.question) {
                      upsertFaq({
                        id: faq.id,
                        question: val,
                        answer: faq.answer,
                        isActive: faq.isActive,
                      });
                    }
                  }}
                  className="flex-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-sm font-bold"
                />
                <label className="flex items-center gap-1 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={faq.isActive}
                    onChange={(e) =>
                      upsertFaq({
                        id: faq.id,
                        question: faq.question,
                        answer: faq.answer,
                        isActive: e.target.checked,
                      })
                    }
                    className="accent-purple"
                  />
                  نشط
                </label>
                <button
                  type="button"
                  onClick={() => deleteFaq(faq.id)}
                  className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600"
                  title="حذف السؤال"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                defaultValue={faq.answer}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  if (val && val !== faq.answer) {
                    upsertFaq({
                      id: faq.id,
                      question: faq.question,
                      answer: val,
                      isActive: faq.isActive,
                    });
                  }
                }}
                className="w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-xs leading-relaxed"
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
