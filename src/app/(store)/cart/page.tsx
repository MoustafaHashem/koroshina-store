"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Minus, Plus, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { useAppStore } from "@/stores/app-store";
import { calculateQuote } from "@/lib/pricing";
import { formatEGP, toArabicDigits } from "@/lib/format";

export default function CartPage() {
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);

  const products = useAppStore((s) => s.products);
  const discounts = useAppStore((s) => s.discounts);
  const coupons = useAppStore((s) => s.coupons);
  const shippingZones = useAppStore((s) => s.shippingZones);
  const settings = useAppStore((s) => s.settings);

  const quote = calculateQuote(
    { items, paymentChannel: "INSTAPAY", paymentPlan: "DEPOSIT_COD" },
    { products, discounts, coupons, shippingZones, settings }
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <h1 className="mb-6 text-2xl font-extrabold text-ink">سلة المشتريات</h1>

      {quote.lines.length === 0 ? (
        <div className="rounded-3xl border border-border bg-surface p-12 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-purple/50" />
          <p className="mt-4 text-lg font-bold text-ink">السلة فارغة حالياً</p>
          <Link
            href="/shop"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-purple px-6 py-3 text-sm font-bold text-white"
          >
            <span>تصفحي المتجر</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            {settings.freeShippingThreshold && (
              <div className="rounded-2xl border border-gold/50 bg-gold-light/70 px-4 py-3 text-xs font-bold text-plum">
                {quote.qualifiesForFreeShipping ? (
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-gold" />
                    مبروك! طلبك مؤهل للشحن المجاني 🎉
                  </span>
                ) : (
                  <span>
                    أضيفي منتجات بقيمة{" "}
                    <strong className="text-purple">
                      {formatEGP(quote.freeShippingRemaining ?? 0)}
                    </strong>{" "}
                    للحصول على شحن مجاني!
                  </span>
                )}
              </div>
            )}

            {quote.lines.map((line) => (
              <div
                key={line.key}
                className="flex gap-4 rounded-2xl border border-border bg-surface p-4 shadow-2xs"
              >
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-cream">
                  <Image
                    src={line.image}
                    alt={line.productName}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/shop/${line.slug}`}
                        className="text-base font-bold text-ink hover:text-purple"
                      >
                        {line.productName}
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted">
                        {line.colorLabel && <span>اللون: {line.colorLabel}</span>}
                        {line.sizeLabel && <span>• المقاس: {line.sizeLabel}</span>}
                        {line.customName && (
                          <span className="font-semibold text-purple">
                            • الاسم: {line.customName}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(line.key)}
                      className="text-muted hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center rounded-xl border border-border bg-cream">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(line.key, line.quantity + 1)
                        }
                        className="p-2"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold">
                        {toArabicDigits(line.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(line.key, line.quantity - 1)
                        }
                        className="p-2"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-base font-extrabold text-purple">
                      {formatEGP(line.lineSubtotal)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="text-base font-extrabold text-ink">ملخص السلة</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between text-muted">
                  <span>المجموع الفرعي</span>
                  <span>{formatEGP(quote.subtotal)}</span>
                </div>
                {quote.discountTotal > 0 && (
                  <div className="flex justify-between font-semibold text-emerald-700">
                    <span>{quote.discountLabel}</span>
                    <span>- {formatEGP(quote.discountTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-3 text-base font-extrabold text-ink">
                  <span>الإجمالي (قبل الشحن)</span>
                  <span className="text-purple">
                    {formatEGP(quote.subtotal - quote.discountTotal)}
                  </span>
                </div>
              </div>
              <Link
                href="/checkout"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-purple py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-plum"
              >
                <span>المتابعة لإتمام الطلب</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
