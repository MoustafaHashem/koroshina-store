"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronLeft,
  MessageCircle,
  Star,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { ProductCard } from "@/components/store/ProductCard";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { cn } from "@/lib/format";

export default function HomePage() {
  const heroSlides = useAppStore((s) => s.heroSlides).filter((s) => s.isActive);
  const categories = useAppStore((s) => s.categories)
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const products = useAppStore((s) => s.products).filter(
    (p) => p.status === "ACTIVE"
  );
  const reviews = useAppStore((s) => s.reviews).filter(
    (r) => r.status === "APPROVED" && r.isFeatured
  );
  const settings = useAppStore((s) => s.settings);

  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const t = setInterval(() => {
      setSlideIdx((i) => (i + 1) % heroSlides.length);
    }, 5000);
    return () => clearInterval(t);
  }, [heroSlides.length]);

  const activeSlide = heroSlides[slideIdx] ?? heroSlides[0];
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);

  const customWaLink = buildWhatsAppLink(
    settings.whatsappNumber,
    "أهلاً Koroshina 💜 عندي تصميم أو لون في بالي وحابة أطلب قطعة مخصوص بالطلب 🧶"
  );

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-4 sm:px-6 sm:py-6">
      {/* 1. Hero Slider */}
      {activeSlide && (
        <section className="relative overflow-hidden rounded-3xl bg-plum shadow-md">
          <div className="relative aspect-[16/11] w-full sm:aspect-[21/9]">
            <Image
              src={activeSlide.imagePath}
              alt={activeSlide.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 1152px"
              className="object-cover transition-all duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-plum/85 via-plum/35 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 flex flex-col items-start justify-end p-5 text-white sm:p-10">
              <h1 className="text-3xl font-extrabold tracking-tight drop-shadow sm:text-5xl">
                {activeSlide.title}
              </h1>
              <p className="mt-1.5 max-w-md text-sm font-medium text-white/95 sm:text-lg">
                {activeSlide.subtitle}
              </p>
              <Link
                href={activeSlide.ctaHref}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-extrabold text-plum shadow-md transition hover:bg-gold-light"
              >
                <span>{activeSlide.ctaLabel}</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Dots */}
          {heroSlides.length > 1 && (
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
              {heroSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`الشريحة ${idx + 1}`}
                  className={cn(
                    "h-2 rounded-full transition-all",
                    idx === slideIdx
                      ? "w-6 bg-white"
                      : "w-2 bg-white/50 hover:bg-white/80"
                  )}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. 5 Circular Categories */}
      <section aria-label="الأقسام الرئيسية">
        <div className="no-scrollbar flex items-center justify-between gap-3 overflow-x-auto py-1 sm:justify-around sm:gap-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/shop?category=${cat.slug}`}
              className="group flex shrink-0 flex-col items-center gap-2"
            >
              <div className="relative h-18 w-18 overflow-hidden rounded-full border-2 border-gold/50 bg-surface p-0.5 shadow-xs transition group-hover:scale-105 group-hover:border-purple sm:h-24 sm:w-24">
                <div className="relative h-full w-full overflow-hidden rounded-full">
                  <Image
                    src={cat.imagePath}
                    alt={cat.name}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </div>
              </div>
              <span className="text-xs font-bold text-ink group-hover:text-purple sm:text-sm">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Best Sellers */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-ink sm:text-2xl">
            الأكثر طلباً
          </h2>
          <Link
            href="/shop?sort=bestseller"
            className="text-sm font-bold text-gold hover:text-purple"
          >
            عرض الكل
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 4. New Arrivals */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-ink sm:text-2xl">
            وصل حديثاً
          </h2>
          <Link
            href="/shop?sort=newest"
            className="text-sm font-bold text-gold hover:text-purple"
          >
            عرض الكل
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 5. Custom Order WhatsApp Banner */}
      <section className="rounded-3xl border border-gold/70 bg-surface p-5 shadow-xs sm:p-7">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-extrabold text-ink sm:text-2xl">
              عندك تصميم أو لون في بالك؟
            </h2>
            <p className="mt-1 text-sm font-semibold text-muted">
              🧶 ننفذهولك مخصوص بالطلب حسب ذوقك ومقاسك
            </p>
          </div>
          <a
            href={customWaLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-purple px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-plum"
          >
            <MessageCircle className="h-4 w-4" />
            <span>اطلبي عبر واتساب</span>
          </a>
        </div>
      </section>

      {/* 6. Customer Reviews */}
      {reviews.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold text-ink sm:text-2xl">
                آراء عميلاتنا
              </h2>
              <div className="flex items-center gap-0.5 text-gold">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-gold" />
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-4 shadow-2xs"
              >
                <div>
                  <div className="mb-2 flex items-center gap-0.5 text-gold">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-gold" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed text-ink">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-muted">
                  <span>{rev.authorName}</span>
                  {rev.isVerifiedBuyer && (
                    <span className="inline-flex items-center gap-0.5 text-gold">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      مشتري موثّق
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 7. Koroshina Classes Banner (toggleable from Admin) */}
      {settings.classesPageVisible && settings.classesBannerVisible && (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-plum via-purple to-plum p-5 text-white shadow-lg sm:p-8">
          {/* Decorative gold inner frame */}
          <div className="pointer-events-none absolute inset-2.5 rounded-2xl border border-gold/45" />

          <div className="relative z-10 flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex-1 text-center sm:text-start">
              <span className="inline-block rounded-full bg-gold px-3.5 py-1 text-xs font-extrabold text-plum">
                Koroshina Classes
              </span>
              <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">
                تعلمي الكروشيه من الصفر
              </h2>
              <p className="mt-1.5 text-sm text-white/90 sm:text-base">
                الكتاب التفاعلي + كورس دينا عمر • شامل الأدوات
              </p>
              <Link
                href="/classes"
                className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gold px-6 py-2.5 text-sm font-extrabold text-plum shadow-md transition hover:bg-gold-light"
              >
                <span>تفاصيل الكورس واحجزي مكانك</span>
                <ChevronLeft className="h-4 w-4" />
              </Link>
            </div>

            <div className="relative h-44 w-36 shrink-0 -rotate-3 overflow-hidden rounded-2xl border-2 border-gold/60 shadow-2xl sm:h-52 sm:w-44">
              <Image
                src="/images/classes/course-cover.jpeg"
                alt="Koroshina Classes Book"
                fill
                sizes="176px"
                className="object-cover"
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
