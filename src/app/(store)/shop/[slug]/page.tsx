"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BadgeCheck,
  Check,
  ChevronDown,
  Heart,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Sparkles,
  Star,
  Upload,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { useCartStore } from "@/stores/cart-store";
import { ProductCard } from "@/components/store/ProductCard";
import { cn, formatEGP, toArabicDigits } from "@/lib/format";
import { trackEvent } from "@/lib/analytics";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const products = useAppStore((s) => s.products);
  const reviews = useAppStore((s) => s.reviews);
  const wishlist = useAppStore((s) => s.wishlist);
  const toggleWishlist = useAppStore((s) => s.toggleWishlist);
  const submitReview = useAppStore((s) => s.submitReview);
  const addItem = useCartStore((s) => s.addItem);

  const product = products.find((p) => p.slug === slug);

  const colorOptions = product?.options.filter((o) => o.type === "COLOR" && o.isAvailable) ?? [];
  const sizeOptions = product?.options.filter((o) => o.type === "SIZE" && o.isAvailable) ?? [];

  const [imgIdx, setImgIdx] = useState(0);
  const [selectedColorId, setSelectedColorId] = useState<string | undefined>(
    colorOptions[0]?.id
  );
  const [selectedSizeId, setSelectedSizeId] = useState<string | undefined>(
    sizeOptions[0]?.id
  );
  const [customName, setCustomName] = useState("");
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [copiedShare, setCopiedShare] = useState(false);

  // Review form state
  const [revName, setRevName] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");
  const [revImages, setRevImages] = useState<string[]>([]);
  const [revSubmitted, setRevSubmitted] = useState(false);

  const productId = product?.id;
  const productCode = product?.code;
  const productName = product?.name;
  const productPrice = product?.price;

  useEffect(() => {
    if (!productId || !productName || productPrice === undefined) return;
    trackEvent("view_item", {
      currency: "EGP",
      value: Math.round(productPrice / 100),
      items: [
        {
          item_id: productCode || productId,
          item_name: productName,
          price: Math.round(productPrice / 100),
        },
      ],
    });
  }, [productId, productCode, productName, productPrice]);

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-ink">المنتج غير موجود</h1>
        <Link
          href="/shop"
          className="mt-4 inline-block rounded-xl bg-purple px-6 py-2.5 text-sm font-bold text-white"
        >
          العودة للمتجر
        </Link>
      </div>
    );
  }

  const isFav = wishlist.includes(product.id);
  const selectedColor = colorOptions.find((o) => o.id === selectedColorId);
  const selectedSize = sizeOptions.find((o) => o.id === selectedSizeId);
  const unitPrice =
    product.price +
    (selectedColor?.priceDelta ?? 0) +
    (selectedSize?.priceDelta ?? 0);

  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(
          ((product.compareAtPrice - product.price) / product.compareAtPrice) *
            100
        )
      : 0;

  // Check ready stock for selected variant
  const matchingVariant = product.variants.find(
    (v) =>
      (v.colorOptionId ?? undefined) === selectedColorId &&
      (v.sizeOptionId ?? undefined) === selectedSizeId
  );
  const readyStock = matchingVariant?.stock ?? 0;
  const isSoldOut =
    product.fulfillment === "READY_TO_SHIP" &&
    readyStock === 0 &&
    product.outOfStockBehavior === "SHOW_SOLD_OUT";
  const effectiveMto =
    product.fulfillment === "MADE_TO_ORDER" ||
    (product.fulfillment === "READY_TO_SHIP" &&
      readyStock < quantity &&
      product.outOfStockBehavior === "CONVERT_TO_MTO");

  const productReviews = reviews.filter(
    (r) => r.productId === product.id && r.status === "APPROVED"
  );
  const related = products
    .filter(
      (p) =>
        p.id !== product.id &&
        p.status === "ACTIVE" &&
        p.categoryId === product.categoryId
    )
    .slice(0, 4);

  const handleAddToCart = () => {
    if (isSoldOut) return;
    addItem({
      productId: product.id,
      colorOptionId: selectedColorId,
      sizeOptionId: selectedSizeId,
      quantity,
      customName: product.allowCustomName ? customName : undefined,
      notes: product.allowNotes ? notes : undefined,
    });
    trackEvent("add_to_cart", {
      currency: "EGP",
      value: Math.round((unitPrice * quantity) / 100),
      items: [
        {
          item_id: product.code || product.id,
          item_name: product.name,
          price: Math.round(unitPrice / 100),
          quantity,
        },
      ],
    });
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleReviewFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3);
    const dataUrls: string[] = [];
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === "string" ? reader.result : "");
        reader.readAsDataURL(f);
      });
      if (dataUrl) dataUrls.push(dataUrl);
    }
    setRevImages(dataUrls);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revComment.trim()) return;
    const res = await submitReview({
      productId: product.id,
      authorName: revName.trim(),
      rating: revRating,
      comment: revComment.trim(),
      images: revImages,
    });
    if (res.ok) {
      setRevName("");
      setRevComment("");
      setRevImages([]);
      setRevSubmitted(true);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-4 sm:px-6 lg:pb-12">
      {/* Breadcrumb */}
      <div className="mb-4 flex items-center justify-between text-xs font-semibold text-muted">
        <div className="flex items-center gap-1.5">
          <Link href="/" className="hover:text-purple">
            الرئيسية
          </Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-purple">
            المتجر
          </Link>
          <span>/</span>
          <span className="text-ink">{product.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink hover:border-purple"
            title="مشاركة"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink hover:border-rose-400"
            title="المفضلة"
          >
            <Heart
              className={cn(
                "h-4 w-4",
                isFav ? "fill-rose-500 text-rose-500" : ""
              )}
            />
          </button>
        </div>
      </div>

      {copiedShare && (
        <div className="mb-3 rounded-xl bg-emerald-50 px-4 py-2 text-center text-xs font-bold text-emerald-800">
          تم نسخ رابط المنتج للمشاركة ✨
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-6">
          <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-3xl border border-border bg-surface shadow-xs">
            <Image
              src={product.images[imgIdx] ?? product.images[0]}
              alt={product.name}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            {product.images.length > 1 && (
              <div className="absolute bottom-3 start-3 flex gap-2">
                {product.images.map((src, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setImgIdx(i)}
                    className={cn(
                      "relative h-14 w-14 overflow-hidden rounded-xl border-2 bg-white shadow-md transition",
                      i === imgIdx
                        ? "border-purple ring-2 ring-gold"
                        : "border-white/80 opacity-80"
                    )}
                  >
                    <Image
                      src={src}
                      alt={`${product.name} ${i + 1}`}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Info & Customization Card */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs sm:p-6">
            {/* Top badges + price */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {isSoldOut ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-800 px-3.5 py-1 text-xs font-bold text-white">
                  نفدت الكمية
                </span>
              ) : effectiveMto ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/60 bg-gold-light px-3.5 py-1 text-xs font-bold text-plum">
                  <Sparkles className="h-3.5 w-3.5 text-gold" />
                  يُصنع خصيصاً لك • خلال{" "}
                  {toArabicDigits(product.leadTimeMinDays ?? 3)}–
                  {toArabicDigits(product.leadTimeMaxDays ?? 5)} أيام
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-800">
                  جاهز للشحن الفوري ({toArabicDigits(readyStock)} قطعة)
                </span>
              )}

              {discountPct > 0 && (
                <span className="rounded-lg bg-gold-light px-2.5 py-1 text-xs font-extrabold text-gold">
                  خصم {toArabicDigits(discountPct)}٪
                </span>
              )}
            </div>

            <div className="mt-4 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-xl font-extrabold text-ink sm:text-2xl">
                  {product.name}
                </h1>
                <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-muted">
                  <Star className="h-4 w-4 fill-gold text-gold" />
                  <span className="text-ink">
                    {toArabicDigits(product.ratingAvg.toFixed(1))}
                  </span>
                  <span>
                    ({toArabicDigits(product.ratingCount + productReviews.length)}{" "}
                    تقييم)
                  </span>
                  <span className="text-border">|</span>
                  <span dir="ltr">{product.code}</span>
                </div>
              </div>

              <div className="text-end">
                {product.compareAtPrice &&
                  product.compareAtPrice > product.price && (
                    <div className="text-xs text-muted line-through">
                      {formatEGP(product.compareAtPrice)}
                    </div>
                  )}
                <div className="text-2xl font-extrabold text-purple">
                  {formatEGP(unitPrice)}
                </div>
              </div>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-muted">
              {product.shortDescription}
            </p>

            {/* Color Swatches */}
            {colorOptions.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-bold text-ink">اختاري اللون</span>
                  <span className="text-xs font-semibold text-purple">
                    {selectedColor?.label}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {colorOptions.map((c) => {
                    const active = c.id === selectedColorId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedColorId(c.id)}
                        title={c.label}
                        className={cn(
                          "relative flex h-10 w-10 items-center justify-center rounded-full border-2 transition",
                          active
                            ? "border-gold ring-2 ring-purple ring-offset-2"
                            : "border-border hover:scale-105"
                        )}
                        style={{ backgroundColor: c.hexColor ?? "#5B2C6F" }}
                      >
                        {active && (
                          <Check className="h-4 w-4 text-white drop-shadow" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Chips */}
            {sizeOptions.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-bold text-ink">اختاري المقاس</span>
                  <Link
                    href="/size-care-guide"
                    className="text-xs font-semibold text-purple underline"
                  >
                    دليل المقاسات
                  </Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizeOptions.map((s) => {
                    const active = s.id === selectedSizeId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSizeId(s.id)}
                        className={cn(
                          "rounded-full border px-4 py-2 text-xs font-bold transition",
                          active
                            ? "border-purple bg-purple text-white shadow-xs"
                            : "border-border bg-cream text-ink hover:border-purple"
                        )}
                      >
                        {s.label}
                        {s.priceDelta !== 0 && (
                          <span className="ms-1 opacity-85">
                            ({s.priceDelta > 0 ? "+" : ""}
                            {formatEGP(s.priceDelta)})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Custom Name */}
            {product.allowCustomName && (
              <div className="mt-5">
                <label className="mb-1.5 block text-sm font-bold text-ink">
                  كتابة اسم مخصص (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={product.customNameMaxLen}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="مثال: سارة أو أميرة..."
                  className="w-full rounded-xl border border-border bg-cream px-4 py-2.5 text-sm outline-none focus:border-purple"
                />
              </div>
            )}

            {/* Notes */}
            {product.allowNotes && (
              <div className="mt-4">
                <label className="mb-1.5 block text-sm font-bold text-ink">
                  ملاحظات إضافية (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="أي تفاصيل تحبي نراعيها في التنفيذ..."
                  className="w-full rounded-xl border border-border bg-cream px-4 py-2.5 text-sm outline-none focus:border-purple"
                />
              </div>
            )}

            {/* Desktop Add-to-Cart */}
            <div className="mt-6 hidden items-center gap-3 lg:flex">
              <div className="flex items-center rounded-xl border border-border bg-cream">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="px-3 py-3 text-ink hover:text-purple"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-sm font-extrabold">
                  {toArabicDigits(quantity)}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-3 text-ink hover:text-purple"
                >
                  <Minus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isSoldOut}
                onClick={handleAddToCart}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-purple px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-plum disabled:cursor-not-allowed disabled:bg-stone-400"
              >
                <ShoppingBag className="h-5 w-5" />
                <span>
                  {isSoldOut
                    ? "نفدت الكمية"
                    : `أضف للسلة • ${formatEGP(unitPrice * quantity)}`}
                </span>
              </button>
            </div>

            {/* Collapsible Details */}
            <div className="mt-6 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setDetailsOpen((o) => !o)}
                className="flex w-full items-center justify-between text-sm font-extrabold text-ink"
              >
                <span>تفاصيل القطعة والخيط</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition",
                    detailsOpen && "rotate-180"
                  )}
                />
              </button>
              {detailsOpen && (
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">
                  {product.details}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-10 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="mb-4 text-lg font-extrabold text-ink">
            تقييمات المنتج ({toArabicDigits(productReviews.length)})
          </h2>
          {productReviews.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">
              كوني أول من يقيّم هذا المنتج 💜
            </div>
          ) : (
            <div className="space-y-3">
              {productReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-border bg-surface p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ink">
                        {rev.authorName}
                      </span>
                      {rev.isVerifiedBuyer && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-gold-light px-2 py-0.5 text-[11px] font-bold text-gold">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          مشتري موثّق
                        </span>
                      )}
                    </div>
                    <div className="flex gap-0.5 text-gold">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-gold" />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-muted">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submit Review Form */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h3 className="text-base font-extrabold text-ink">أضيفي تقييمك</h3>
            {revSubmitted ? (
              <div className="mt-3 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                شكراً لتقييمك 💜 سيتم نشره فور مراجعته من الإدارة.
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="mt-3 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    التقييم
                  </label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRevRating(n)}
                        className="p-0.5"
                      >
                        <Star
                          className={cn(
                            "h-6 w-6",
                            n <= revRating
                              ? "fill-gold text-gold"
                              : "text-border"
                          )}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  required
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  placeholder="اسمك"
                  className="w-full rounded-xl border border-border bg-cream px-3.5 py-2 text-sm outline-none focus:border-purple"
                />
                <textarea
                  required
                  rows={3}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="شاركينا رأيك في الخامة والشغل..."
                  className="w-full rounded-xl border border-border bg-cream px-3.5 py-2 text-sm outline-none focus:border-purple"
                />
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gold bg-cream/60 px-3 py-2.5 text-xs font-bold text-muted hover:text-purple">
                  <Upload className="h-4 w-4 text-gold" />
                  <span>
                    {revImages.length > 0
                      ? `تم اختيار ${toArabicDigits(revImages.length)} صور`
                      : "إرفاق صور (حتى ٣ صور - اختياري)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleReviewFiles}
                    className="hidden"
                  />
                </label>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-purple py-2.5 text-sm font-bold text-white transition hover:bg-plum"
                >
                  إرسال التقييم
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Related products */}
      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-lg font-extrabold text-ink">
            منتجات مشابهة قد تعجبك
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Add-to-Cart Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 p-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="flex items-center rounded-xl border border-border bg-cream">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="px-2.5 py-2.5 text-ink"
            >
              <Plus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-sm font-extrabold">
              {toArabicDigits(quantity)}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="px-2.5 py-2.5 text-ink"
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={isSoldOut}
            onClick={handleAddToCart}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-purple py-3 text-sm font-extrabold text-white shadow-sm disabled:bg-stone-400"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>
              {isSoldOut
                ? "نفدت الكمية"
                : `أضف للسلة • ${formatEGP(unitPrice * quantity)}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
