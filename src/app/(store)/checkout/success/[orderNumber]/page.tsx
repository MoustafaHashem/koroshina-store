"use client";

import { use } from "react";
import Link from "next/link";
import { CheckCircle2, MessageCircle, PackageSearch } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { formatEGP } from "@/lib/format";
import { buildCustomerOrderMessage, buildWhatsAppLink } from "@/lib/whatsapp";

export default function CheckoutSuccessPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const orders = useAppStore((s) => s.orders);
  const settings = useAppStore((s) => s.settings);
  const order = orders.find((o) => o.orderNumber === orderNumber);

  const waHref = order
    ? buildWhatsAppLink(settings.whatsappNumber, buildCustomerOrderMessage(order))
    : buildWhatsAppLink(
        settings.whatsappNumber,
        `أهلاً Koroshina 💜 قمت بتأكيد طلب رقم ${orderNumber}`
      );

  return (
    <div className="mx-auto max-w-xl px-4 py-12 text-center">
      <div className="rounded-3xl border border-border bg-surface p-8 shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-ink">
          تم استلام طلبك بنجاح! 💜
        </h1>
        <p className="mt-2 text-sm text-muted">
          طلبك الآن في حالة <strong>بانتظار مراجعة العربون</strong>، وسنتواصل
          معكِ فور التأكيد.
        </p>

        <div className="mt-6 rounded-2xl border border-gold/50 bg-gold-light/60 p-4">
          <div className="text-xs font-bold text-muted">رقم الطلب</div>
          <div
            className="mt-1 text-2xl font-extrabold tracking-wider text-plum"
            dir="ltr"
          >
            {orderNumber}
          </div>
          {order && (
            <div className="mt-3 flex justify-center gap-6 border-t border-gold/30 pt-3 text-xs font-bold text-ink">
              <span>الإجمالي: {formatEGP(order.total)}</span>
              <span>المحوّل: {formatEGP(order.amountDueNow)}</span>
              {order.remainderCOD > 0 && (
                <span>عند الاستلام: {formatEGP(order.remainderCOD)}</span>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-5 w-5" />
            <span>تابعي طلبك على واتساب</span>
          </a>
          <Link
            href="/track-order"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-purple/30 bg-surface py-3.5 text-sm font-extrabold text-purple transition hover:bg-cream"
          >
            <PackageSearch className="h-5 w-5" />
            <span>تتبع حالة الطلب</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
