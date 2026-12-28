"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X, Sparkles } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { useAppStore } from "@/stores/app-store";
import { calculateQuote } from "@/lib/pricing";
import { formatEGP, toArabicDigits } from "@/lib/format";

export function CartDrawer() {
  const isOpen = useCartStore((s) => s.isDrawerOpen);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);

  const products = useAppStore((s) => s.products);
  const discounts = useAppStore((s) => s.discounts);
  const coupons = useAppStore((s) => s.coupons);
  const shippingZones = useAppStore((s) => s.shippingZones);
  const settings = useAppStore((s) => s.settings);

  if (!isOpen) return null;

  const quote = calculateQuote(
    {
      items,
      paymentChannel: "INSTAPAY",
      paymentPlan: "DEPOSIT_COD",
    },
    { products, discounts, coupons, shippingZones, settings }
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-plum/45 backdrop-blur-xs"
        onClick={closeDrawer}
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-cream shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-surface px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-purple" />
            <h2 className="text-base font-extrabold text-ink">
              سلة المشتريات ({toArabicDigits(quote.lines.reduce((a, l) => a + l.quantity, 0))})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="rounded-lg p-1.5 text-muted hover:bg-cream"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free shipping progress */}
        {quote.lines.length > 0 && settings.freeShippingThreshold && (
          <div className="border-b border-border bg-gold-light/70 px-5 py-2.5 text-xs font-bold text-plum">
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

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-4">
          {quote.lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-dark text-purple">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <p className="mt-4 text-base font-bold text-ink">سلتك فارغة حالياً</p>
              <p className="mt-1 text-xs text-muted">
                اكتشفي قطع الكروشيه اليدوية المصنوعة بحب
              </p>
              <Link
                href="/shop"
                onClick={closeDrawer}
                className="mt-5 rounded-xl bg-purple px-6 py-2.5 text-sm font-bold text-white transition hover:bg-plum"
              >
                تسوقي الآن
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {quote.lines.map((line) => (
                <div
                  key={line.key}
                  className="flex gap-3 rounded-2xl border border-border bg-surface p-3 shadow-2xs"
                >
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-cream">
                    <Image
                      src={line.image}
                      alt={line.productName}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/shop/${line.slug}`}
                          onClick={closeDrawer}
                          className="line-clamp-1 text-sm font-bold text-ink hover:text-purple"
                        >
                          {line.productName}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap gap-1.5 text-[11px] text-muted">
                          {line.colorLabel && <span>اللون: {line.colorLabel}</span>}
                          {line.sizeLabel && <span>• المقاس: {line.sizeLabel}</span>}
                          {line.customName && (
                            <span className="text-purple">
                              • اسم: {line.customName}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(line.key)}
                        className="text-muted/70 hover:text-rose-600"
                        aria-label="حذف"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-lg border border-border bg-cream">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(line.key, line.quantity + 1)
                          }
                          className="p-1.5 text-ink hover:text-purple"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold">
                          {toArabicDigits(line.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(line.key, line.quantity - 1)
                          }
                          className="p-1.5 text-ink hover:text-purple"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-extrabold text-purple">
                        {formatEGP(line.lineSubtotal)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {quote.lines.length > 0 && (
          <div className="border-t border-border bg-surface p-4">
            <div className="mb-3 space-y-1 text-sm">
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
              <div className="flex justify-between pt-1 text-base font-extrabold text-ink">
                <span>الإجمالي (قبل الشحن)</span>
                <span className="text-purple">
                  {formatEGP(quote.subtotal - quote.discountTotal)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={closeDrawer}
                className="flex items-center justify-center rounded-xl border border-purple/30 bg-surface py-3 text-sm font-bold text-purple transition hover:bg-cream"
              >
                عرض السلة
              </Link>
              <Link
                href="/checkout"
                onClick={closeDrawer}
                className="flex items-center justify-center rounded-xl bg-purple py-3 text-sm font-bold text-white shadow-sm transition hover:bg-plum"
              >
                إتمام الطلب
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
