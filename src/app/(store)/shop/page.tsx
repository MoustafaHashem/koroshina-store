"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { ProductCard } from "@/components/store/ProductCard";
import { cn, normalizeArabicSearch, toArabicDigits } from "@/lib/format";

function ShopContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const categories = useAppStore((s) => s.categories).filter((c) => c.isActive);
  const subSections = useAppStore((s) => s.subSections);
  const products = useAppStore((s) => s.products);

  const initialCat = searchParams.get("category") ?? "all";
  const initialQ = searchParams.get("q") ?? "";
  const initialSort = searchParams.get("sort") ?? "newest";

  const [selectedCat, setSelectedCat] = useState(initialCat);
  const [selectedSub, setSelectedSub] = useState("all");
  const [query, setQuery] = useState(initialQ);
  const [sortBy, setSortBy] = useState(initialSort);

  const activeCategory = categories.find((c) => c.slug === selectedCat);
  const availableSubs = activeCategory
    ? subSections.filter((s) => s.categoryId === activeCategory.id)
    : [];

  const filtered = useMemo(() => {
    const qNorm = normalizeArabicSearch(query);

    return products
      .filter((p) => {
        if (p.status !== "ACTIVE") return false;
        // Hide READY_TO_SHIP out-of-stock products configured as HIDE
        if (
          p.fulfillment === "READY_TO_SHIP" &&
          p.outOfStockBehavior === "HIDE" &&
          p.variants.reduce((acc, v) => acc + v.stock, 0) === 0
        ) {
          return false;
        }
        if (activeCategory && p.categoryId !== activeCategory.id) return false;
        if (selectedSub !== "all" && p.subSectionId !== selectedSub) return false;
        if (qNorm) {
          const hay = normalizeArabicSearch(
            `${p.name} ${p.code} ${p.shortDescription}`
          );
          if (!hay.includes(qNorm)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "price-asc") return a.price - b.price;
        if (sortBy === "price-desc") return b.price - a.price;
        if (sortBy === "bestseller")
          return Number(b.isBestSeller) - Number(a.isBestSeller);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [products, activeCategory, selectedSub, query, sortBy]);

  const handleCategoryChange = (slug: string) => {
    setSelectedCat(slug);
    setSelectedSub("all");
    const params = new URLSearchParams(searchParams.toString());
    if (slug === "all") params.delete("category");
    else params.set("category", slug);
    router.replace(`/shop?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
            {activeCategory ? `قسم ${activeCategory.name}` : "كل المنتجات"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {activeCategory?.description ??
              "تصفحي قطع الكروشيه اليدوية المصنوعة بحب واختاري ما يناسبك"}
          </p>
        </div>
        <span className="text-xs font-bold text-muted">
          {toArabicDigits(filtered.length)} منتج
        </span>
      </div>

      {/* Search & Sort Bar */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحثي باسم المنتج أو الكود (مثل: حقيبة، فانوس، P001)..."
            className="w-full rounded-xl border border-border bg-surface py-2.5 pe-9 ps-10 text-sm outline-none focus:border-purple"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute top-1/2 end-3 -translate-y-1/2 text-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-purple" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm font-semibold text-ink outline-none focus:border-purple sm:w-48"
          >
            <option value="newest">الأحدث</option>
            <option value="bestseller">الأكثر طلباً</option>
            <option value="price-asc">السعر: من الأقل للأعلى</option>
            <option value="price-desc">السعر: من الأعلى للأقل</option>
          </select>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => handleCategoryChange("all")}
          className={cn(
            "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition",
            selectedCat === "all"
              ? "bg-purple text-white shadow-xs"
              : "border border-border bg-surface text-ink hover:border-purple/50"
          )}
        >
          الكل
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => handleCategoryChange(c.slug)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-xs font-bold transition",
              selectedCat === c.slug
                ? "bg-purple text-white shadow-xs"
                : "border border-border bg-surface text-ink hover:border-purple/50"
            )}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Sub-section Pills */}
      {availableSubs.length > 0 && (
        <div className="no-scrollbar mb-6 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedSub("all")}
            className={cn(
              "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              selectedSub === "all"
                ? "bg-gold text-plum"
                : "bg-cream-dark text-muted hover:text-ink"
            )}
          >
            كل الأقسام الفرعية
          </button>
          {availableSubs.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setSelectedSub(sub.id)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                selectedSub === sub.id
                  ? "bg-gold text-plum"
                  : "bg-cream-dark text-muted hover:text-ink"
              )}
            >
              {sub.name}
            </button>
          ))}
        </div>
      )}

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-border bg-surface p-12 text-center">
          <p className="text-base font-bold text-ink">
            لا توجد منتجات مطابقة لبحثك حالياً
          </p>
          <p className="mt-1 text-sm text-muted">
            جربي تغيير القسم أو مسح كلمة البحث
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              handleCategoryChange("all");
            }}
            className="mt-4 rounded-xl bg-purple px-5 py-2 text-sm font-bold text-white"
          >
            عرض كل المنتجات
          </button>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-muted">
          جاري تحميل المتجر...
        </div>
      }
    >
      <ShopContent />
    </Suspense>
  );
}
