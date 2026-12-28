"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Rocket,
  Sparkles,
  Ticket,
  Upload,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import {
  cn,
  formatEGP,
  isValidEgyptPhone,
  normalizeEgyptPhone,
  toArabicDigits,
} from "@/lib/format";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import type { CourseRegistration, PaymentChannel } from "@/types/domain";

export default function ClassesPage() {
  const settings = useAppStore((s) => s.settings);
  const course = useAppStore((s) => s.course);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredStart, setPreferredStart] = useState(
    course.startDates[0] ?? ""
  );
  const [notes, setNotes] = useState("");
  const [channel, setChannel] = useState<PaymentChannel>("INSTAPAY");
  const [receiptDataUrl, setReceiptDataUrl] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CourseRegistration | null>(null);

  if (!settings.classesPageVisible) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-ink">
          صفحة Koroshina Classes غير متاحة حالياً
        </h1>
        <p className="mt-2 text-sm text-muted">
          ترقبي فتح باب الحجز للدفعة القادمة قريباً 💜
        </p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-xl bg-purple px-6 py-2.5 text-sm font-bold text-white"
        >
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  const seatsRemaining = Math.max(0, course.seatsTotal - course.seatsBooked);
  const transferTarget =
    channel === "INSTAPAY" ? settings.instapayHandle : settings.walletNumber;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(transferTarget);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setReceiptDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("يرجى كتابة الاسم الكامل.");
      return;
    }
    if (!isValidEgyptPhone(phone)) {
      setError("يرجى إدخال رقم واتساب مصري صحيح يبدأ بـ 01.");
      return;
    }
    if (!receiptDataUrl) {
      setError("يرجى رفع صورة إيصال عربون الحجز.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/course-registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: normalizeEgyptPhone(phone),
          preferredStart,
          notes: notes.trim() || undefined,
          paymentChannel: channel,
          receiptDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "تعذر تسجيل الحجز حالياً.");
        return;
      }
      setCreated(data.registration);
    } catch {
      setError("حدث خطأ في الاتصال.");
    } finally {
      setSubmitting(false);
    }
  };

  const chipIcons = [Briefcase, BookOpen, Rocket];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-5 sm:px-6">
      {/* Hero Banner matching ref-5.jpeg */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-plum via-purple to-plum p-5 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute inset-2.5 rounded-2xl border border-gold/45" />
        <div className="relative z-10 flex flex-col items-center gap-6 sm:flex-row">
          <div className="flex-1 text-center sm:text-start">
            <span className="inline-block rounded-full bg-gold px-3.5 py-1 text-xs font-extrabold text-plum">
              {course.badge}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold sm:text-4xl">
              {course.title}
            </h1>
            <p className="mt-1.5 text-sm font-medium text-white/90 sm:text-base">
              {course.subtitle}
            </p>
            <p className="mt-3 text-xs font-semibold text-gold-light">
              المقاعد المتبقية للدفعة القادمة: {toArabicDigits(seatsRemaining)}{" "}
              مقاعد فقط
            </p>
          </div>
          <div className="relative h-44 w-44 shrink-0 overflow-hidden rounded-2xl border-2 border-gold/60 shadow-2xl sm:h-52 sm:w-52">
            <Image
              src={course.coverPath}
              alt="Koroshina Classes"
              fill
              priority
              sizes="208px"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* 3 Feature Chips */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {course.featureChips.map((chip, i) => {
          const Icon = chipIcons[i] ?? Sparkles;
          return (
            <div
              key={chip}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-surface p-3 text-center shadow-2xs sm:flex-row sm:p-4"
            >
              <Icon className="h-4 w-4 text-gold" />
              <span className="text-xs font-extrabold text-ink sm:text-sm">
                {chip}
              </span>
            </div>
          );
        })}
      </div>

      {/* Curriculum & Copy */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <Sparkles className="h-5 w-5 text-gold" />
          ماذا ستتعلمين في الكورس؟
        </h2>
        <p className="mt-3 rounded-2xl bg-cream p-4 text-sm leading-relaxed text-ink">
          {course.shortDescription}
        </p>

        <ul className="mt-4 space-y-2.5">
          {course.learnPoints.map((pt) => (
            <li key={pt} className="flex items-start gap-2.5 text-sm text-ink">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-purple" />
              <span>{pt}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 grid gap-3 border-t border-border pt-4 text-xs sm:grid-cols-3">
          <div className="rounded-xl bg-cream p-3">
            <div className="font-bold text-muted">عدد الحصص</div>
            <div className="mt-0.5 font-extrabold text-ink">
              {course.sessionsInfo}
            </div>
          </div>
          <div className="rounded-xl bg-cream p-3">
            <div className="font-bold text-muted">نظام الكورس</div>
            <div className="mt-0.5 font-extrabold text-ink">{course.mode}</div>
          </div>
          <div className="rounded-xl bg-cream p-3">
            <div className="font-bold text-muted">الكتاب التفاعلي</div>
            <div className="mt-0.5 font-extrabold text-purple">
              مشمول ضمن الكورس فقط (لا يُباع منفرداً)
            </div>
          </div>
        </div>
      </section>

      {/* Single Package Booking Form */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
          <Ticket className="h-5 w-5 text-purple" />
          احجزي مقعدك الآن
        </h2>

        {created ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h3 className="mt-3 text-lg font-extrabold text-emerald-900">
              تم استلام طلب حجزك في Koroshina Classes! 💜
            </h3>
            <p className="mt-1 text-sm text-emerald-800">
              رقم الحجز:{" "}
              <strong dir="ltr">{created.registrationNumber}</strong>
            </p>
            <a
              href={buildWhatsAppLink(
                settings.whatsappNumber,
                `أهلاً Koroshina 💜 حجزت في كورس الكروشيه التفاعلي برقم ${created.registrationNumber} — الاسم: ${created.name}`
              )}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white"
            >
              <MessageCircle className="h-4 w-4" />
              تأكيد الحجز عبر واتساب
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {/* Single selected package card */}
            <div className="flex items-start justify-between gap-3 rounded-2xl border-2 border-purple bg-purple/5 p-4">
              <div>
                <div className="text-sm font-extrabold text-ink sm:text-base">
                  الكورس كامل + الأدوات والكتاب التفاعلي
                </div>
                <div className="mt-1 text-xs font-semibold text-muted">
                  <strong className="text-purple">
                    {formatEGP(course.price)}
                  </strong>{" "}
                  • عربون الحجز{" "}
                  <strong className="text-plum">
                    {formatEGP(course.depositAmount)}
                  </strong>{" "}
                  عبر InstaPay أو فودافون كاش
                </div>
              </div>
              <CheckCircle2 className="h-5 w-5 shrink-0 text-purple" />
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">
                {error}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  الاسم الكامل *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: فاطمة أحمد"
                  className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-muted">
                  رقم الواتساب *
                </label>
                <input
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01xxxxxxxxx"
                  className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-end text-sm outline-none focus:border-purple"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-muted">
                الموعد المفضل للدفعة
              </label>
              <select
                value={preferredStart}
                onChange={(e) => setPreferredStart(e.target.value)}
                className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-purple"
              >
                {course.startDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Channel & copyable handle */}
            <div className="flex gap-2">
              {(["INSTAPAY", "WALLET"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={cn(
                    "flex-1 rounded-xl border py-2.5 text-xs font-extrabold transition",
                    channel === ch
                      ? "border-purple bg-purple text-white"
                      : "border-border bg-cream text-ink"
                  )}
                >
                  {ch === "INSTAPAY" ? "InstaPay" : "Vodafone Cash"}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-gold/50 bg-gold-light/60 px-4 py-3">
              <div>
                <div className="text-[11px] font-bold text-muted">
                  حولي عربون الحجز ({formatEGP(course.depositAmount)}) إلى:
                </div>
                <div className="font-extrabold text-plum" dir="ltr">
                  {transferTarget}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-xl bg-purple px-3.5 py-2 text-xs font-bold text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "تم" : "نسخ"}
              </button>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gold/80 bg-cream/60 p-4 text-center">
              <Upload className="h-6 w-6 text-gold" />
              <span className="mt-1.5 text-xs font-extrabold text-ink">
                {receiptName || "ارفعي صورة إيصال عربون الحجز *"}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFile}
                className="hidden"
              />
            </label>

            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات أو استفسارات (اختياري)"
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-2xl bg-purple py-4 text-sm font-extrabold text-white shadow-md transition hover:bg-plum disabled:opacity-60"
            >
              {submitting
                ? "جاري رفع الإيصال وتأكيد الحجز..."
                : `تأكيد الحجز وإرسال إيصال العربون (${formatEGP(course.depositAmount)})`}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
