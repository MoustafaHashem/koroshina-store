"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, Star } from "lucide-react";
import { formatEGP, toArabicDigits, cn } from "@/lib/format";
import { useAppStore } from "@/stores/app-store";
import type { Product } from "@/types/domain";

interface ProductCardProps {
  product: Product;
  className?: string;
}

export function ProductCard({ product, className }: ProductCardProps) {
  const wishlist = useAppStore((s) => s.wishlist);
  const toggleWishlist = useAppStore((s) => s.toggleWishlist);
  const isFav = wishlist.includes(product.id);

  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(
          ((product.compareAtPrice - product.price) / product.compareAtPrice) *
            100
        )
      : 0;

  const totalReadyStock =
    product.fulfillment === "READY_TO_SHIP"
      ? product.variants.reduce((acc, v) => acc + v.stock, 0)
      : null;
  const isSoldOut =
    product.fulfillment === "READY_TO_SHIP" &&
    totalReadyStock === 0 &&
    product.outOfStockBehavior === "SHOW_SOLD_OUT";

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-surface shadow-[0_2px_10px_rgba(59,29,74,0.04)] transition-all hover:shadow-[0_8px_24px_rgba(59,29,74,0.09)]",
        className
      )}
    >
      {/* Image area */}
      <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-cream">
        <Link href={`/shop/${product.slug}`} className="block h-full w-full">
          <Image
            src={product.images[0] ?? "/images/categories/women.jpeg"}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Discount badge (top-start in RTL = top-right) */}
        {discountPct > 0 && !isSoldOut && (
          <span className="absolute top-2.5 start-2.5 rounded-lg bg-gold px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
            خصم {toArabicDigits(discountPct)}٪
          </span>
        )}

        {isSoldOut && (
          <span className="absolute top-2.5 start-2.5 rounded-lg bg-stone-800/85 px-2.5 py-0.5 text-[11px] font-bold text-white">
            نفدت
          </span>
        )}

        {/* Wishlist button (top-end in RTL = top-left) */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isFav ? "إزالة من المفضلة" : "إضافة للمفضلة"}
          className="absolute top-2.5 end-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm backdrop-blur transition hover:scale-105"
        >
          <Heart
            className={cn(
              "h-4 w-4 transition",
              isFav ? "fill-rose-500 text-rose-500" : "text-ink/75"
            )}
          />
        </button>
      </div>

      {/* Info area */}
      <Link
        href={`/shop/${product.slug}`}
        className="flex flex-1 flex-col justify-between p-3"
      >
        <div>
          <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-muted">
            <Star className="h-3.5 w-3.5 fill-gold text-gold" />
            <span>{toArabicDigits(product.ratingAvg.toFixed(1))}</span>
            <span className="text-[10px] text-muted/70">
              ({toArabicDigits(product.ratingCount)})
            </span>
          </div>
          <h3 className="line-clamp-2 text-sm font-bold leading-snug text-ink group-hover:text-purple">
            {product.name}
          </h3>
        </div>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-1.5">
          <span className="text-sm font-extrabold text-purple sm:text-base">
            {formatEGP(product.price)}
          </span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-xs text-muted line-through">
              {formatEGP(product.compareAtPrice)}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
