"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, Printer } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { DEPOSIT_LEGAL_NOTICE, ORDER_STATUS_META } from "@/lib/status";
import { buildAdminStatusWhatsApp, buildWhatsAppLink } from "@/lib/whatsapp";
import {
  formatArabicDate,
  formatEGP,
  toArabicDigits,
} from "@/lib/format";

export default function AdminStandaloneInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const orders = useAppStore((s) => s.orders);
  const settings = useAppStore((s) => s.settings);
  const order = orders.find((o) => o.id === id || o.orderNumber === id);

  if (!order) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cream p-6 text-center">
        <p className="text-lg font-extrabold text-ink">الفاتورة غير موجودة</p>
        <Link
          href="/admin/orders"
          className="mt-4 rounded-xl bg-purple px-5 py-2.5 text-sm font-bold text-white"
        >
          العودة للطلبات
        </Link>
      </div>
    );
  }

  const paymentLabel =
    order.paymentPlan === "FULL"
      ? `دفع كامل (${order.paymentChannel === "INSTAPAY" ? "InstaPay" : "Vodafone Cash"})`
      : `عربون (${order.paymentChannel === "INSTAPAY" ? "InstaPay" : "Vodafone Cash"}) + الباقي عند الاستلام`;

  return (
    <div className="min-h-screen bg-cream-dark/60 px-3 py-6 print:bg-white print:p-0">
      {/* Top Action Bar (hidden when printing / saving PDF) */}
      <div className="mx-auto mb-5 flex max-w-[800px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-xs print:hidden">
        <Link
          href={`/admin/orders?selected=${order.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-purple"
        >
          <ArrowRight className="h-4 w-4" />
          العودة للطلبات
        </Link>

        <div className="flex items-center gap-2">
          <a
            href={buildWhatsAppLink(
              order.phone,
              buildAdminStatusWhatsApp(order)
            )}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            إرسال رسالة واتساب
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-purple px-5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-plum"
          >
            <Printer className="h-4 w-4" />
            طباعة / حفظ PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Invoice Sheet */}
      <article className="mx-auto max-w-[800px] overflow-hidden rounded-3xl border border-gold/60 bg-white shadow-xl print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Top Royal Plum & Gold Accent Strip */}
        <div className="h-2.5 bg-gradient-to-l from-plum via-purple to-gold" />

        <div className="p-6 sm:p-10 print:p-8">
          {/* Header: Right = Invoice Meta, Center = فاتورة كروشينا, Left = Brand Logo */}
          <header className="grid grid-cols-1 items-center gap-4 border-b-2 border-gold/40 pb-6 sm:grid-cols-3">
            {/* Start (Right in RTL): Invoice Number & Date */}
            <div className="space-y-1 text-center sm:text-start">
              <div className="text-[11px] font-bold text-muted">رقم الفاتورة</div>
              <div
                className="text-lg font-extrabold tracking-wide text-plum"
                dir="ltr"
              >
                {order.orderNumber}
              </div>
              <div className="text-xs font-semibold text-muted">
                التاريخ: {formatArabicDate(order.createdAt)}
              </div>
              <div className="inline-block rounded-full bg-purple/10 px-2.5 py-0.5 text-[11px] font-bold text-purple">
                {ORDER_STATUS_META[order.status].label}
              </div>
            </div>

            {/* Center: فاتورة كروشينا */}
            <div className="text-center">
              <h1 className="text-2xl font-extrabold text-plum sm:text-3xl">
                فاتورة كروشينا
              </h1>
              <p className="mt-1 text-[11px] font-bold text-gold">
                فاتورة مبيعات • قطع كروشيه يدوية
              </p>
            </div>

            {/* End (Left in RTL): Logo */}
            <div className="flex justify-center sm:justify-end">
              <BrandLogo size="md" />
            </div>
          </header>

          {/* Customer & Order Info Cards */}
          <section className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-cream/60 p-4">
              <h2 className="mb-2 text-xs font-extrabold text-purple">
                بيانات العميلة والتوصيل
              </h2>
              <div className="space-y-1.5 text-xs text-ink">
                <div>
                  <span className="text-muted">الاسم: </span>
                  <strong className="text-sm">{order.customerName}</strong>
                </div>
                <div>
                  <span className="text-muted">رقم الموبايل: </span>
                  <strong dir="ltr">{order.phone}</strong>
                </div>
                <div>
                  <span className="text-muted">المحافظة: </span>
                  <strong>{order.governorate}</strong>
                </div>
                <div>
                  <span className="text-muted">العنوان: </span>
                  <strong>{order.addressLine}</strong>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-cream/60 p-4">
              <h2 className="mb-2 text-xs font-extrabold text-purple">
                بيانات الدفع والشحن
              </h2>
              <div className="space-y-1.5 text-xs text-ink">
                <div>
                  <span className="text-muted">طريقة الدفع: </span>
                  <strong>{paymentLabel}</strong>
                </div>
                {order.transactionRef && (
                  <div>
                    <span className="text-muted">مرجع التحويل: </span>
                    <strong dir="ltr">{order.transactionRef}</strong>
                  </div>
                )}
                <div>
                  <span className="text-muted">شركة الشحن: </span>
                  <strong>{order.courierName ?? settings.courierName}</strong>
                </div>
                {order.trackingNumber && (
                  <div>
                    <span className="text-muted">رقم البوليصة: </span>
                    <strong dir="ltr">{order.trackingNumber}</strong>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Items Table */}
          <section className="mt-6 overflow-hidden rounded-2xl border border-border">
            <table className="w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-plum text-white">
                  <th className="px-4 py-3 text-start font-bold">#</th>
                  <th className="px-4 py-3 text-start font-bold">المنتج والتفاصيل</th>
                  <th className="px-3 py-3 text-center font-bold">الكمية</th>
                  <th className="px-3 py-3 text-center font-bold">سعر القطعة</th>
                  <th className="px-4 py-3 text-end font-bold">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {order.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-bold text-muted">
                      {toArabicDigits(idx + 1)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-extrabold text-ink">
                        {item.productName}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted">
                        {[
                          item.colorLabel && `اللون: ${item.colorLabel}`,
                          item.sizeLabel && `المقاس: ${item.sizeLabel}`,
                          item.customName && `اسم مخصص: ${item.customName}`,
                          item.fulfillment === "MADE_TO_ORDER"
                            ? "تصنيع بالطلب"
                            : "جاهز للشحن",
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </div>
                      {item.notes && (
                        <div className="mt-0.5 text-[11px] text-purple">
                          ملاحظة: {item.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center font-bold">
                      {toArabicDigits(item.quantity)}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-muted">
                      {formatEGP(item.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-end font-extrabold text-ink">
                      {formatEGP(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Totals Box */}
          <section className="mt-6 flex justify-end">
            <div className="w-full space-y-2 rounded-2xl border border-gold/50 bg-cream/70 p-4 text-sm sm:w-80">
              <div className="flex justify-between text-muted">
                <span>المجموع الفرعي</span>
                <span className="font-bold text-ink">
                  {formatEGP(order.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-muted">
                <span>الشحن ({order.governorate})</span>
                <span className="font-bold text-ink">
                  {order.shippingCharged === 0
                    ? "مجاناً"
                    : formatEGP(order.shippingCharged)}
                </span>
              </div>
              {order.discountTotal > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>{order.discountLabel ?? "خصم"}</span>
                  <span className="font-bold">
                    - {formatEGP(order.discountTotal)}
                  </span>
                </div>
              )}
              {order.pointsValue > 0 && (
                <div className="flex justify-between text-gold">
                  <span>خصم نقاط الولاء</span>
                  <span className="font-bold">
                    - {formatEGP(order.pointsValue)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2.5 text-base font-extrabold text-plum">
                <span>الإجمالي الكلي</span>
                <span>{formatEGP(order.total)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-emerald-800">
                <span>المدفوع (عربون / تحويل)</span>
                <span>{formatEGP(order.amountDueNow)}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-purple px-3 py-2 text-sm font-extrabold text-white">
                <span>المطلوب عند الاستلام</span>
                <span>{formatEGP(order.remainderCOD)}</span>
              </div>
            </div>
          </section>

          {/* Legal & Store Footer */}
          <footer className="mt-8 space-y-3 border-t border-border pt-5 text-center">
            <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-[11px] font-semibold text-amber-900">
              {DEPOSIT_LEGAL_NOTICE}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-semibold text-muted">
              <span>واتساب: <strong dir="ltr">{settings.whatsappNumber}</strong></span>
              <span>البريد: <strong dir="ltr">{settings.email}</strong></span>
              <span dir="ltr">koroshina.me</span>
            </div>
            <p className="text-[11px] font-bold text-muted/80">
              فاتورة مبيعات — ليست فاتورة ضريبية إلكترونية • شكراً لاختيارك Koroshina by Dina Omar 💜
            </p>
          </footer>
        </div>
      </article>
    </div>
  );
}
