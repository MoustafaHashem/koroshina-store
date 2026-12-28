"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  MapPin,
  MessageCircle,
  PackageSearch,
  PauseCircle,
  Send,
  ShoppingBag,
  Sparkles,
  Upload,
  User,
} from "lucide-react";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { useCartStore } from "@/stores/cart-store";
import { useAppStore } from "@/stores/app-store";
import { GoogleSignInButton } from "@/components/ui/GoogleSignInButton";
import { calculateQuote } from "@/lib/pricing";
import { DEPOSIT_LEGAL_NOTICE } from "@/lib/status";
import {
  cn,
  formatEGP,
  isValidEgyptPhone,
  normalizeEgyptPhone,
  toArabicDigits,
} from "@/lib/format";
import type { PaymentChannel, PaymentPlan } from "@/types/domain";

type CheckoutOption = "INSTAPAY_DEPOSIT" | "WALLET_DEPOSIT" | "FULL";

export default function CheckoutPage() {
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);

  const products = useAppStore((s) => s.products);
  const discounts = useAppStore((s) => s.discounts);
  const coupons = useAppStore((s) => s.coupons);
  const shippingZones = useAppStore((s) => s.shippingZones);
  const settings = useAppStore((s) => s.settings);
  const isLoggedIn = useAppStore((s) => s.isCustomerLoggedIn);
  const customer = useAppStore((s) => s.customer);
  const hydrateFromServer = useAppStore((s) => s.hydrateFromServer);
  const [submitting, setSubmitting] = useState(false);

  const defaultAddr =
    isLoggedIn && customer.addresses.length > 0
      ? customer.addresses.find((a) => a.isDefault) ?? customer.addresses[0]
      : undefined;

  const [customerName, setCustomerName] = useState(
    defaultAddr?.recipientName ?? (isLoggedIn ? customer.name : "")
  );
  const [phone, setPhone] = useState(
    defaultAddr?.phone ?? (isLoggedIn ? customer.phone : "")
  );
  const [governorate, setGovernorate] = useState(
    defaultAddr?.governorate ?? "القاهرة"
  );
  const [addressLine, setAddressLine] = useState(
    defaultAddr ? `${defaultAddr.area ? defaultAddr.area + " - " : ""}${defaultAddr.line}` : ""
  );
  const [customerNotes, setCustomerNotes] = useState("");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [usePoints, setUsePoints] = useState(false);

  const [paymentOption, setPaymentOption] =
    useState<CheckoutOption>("INSTAPAY_DEPOSIT");
  const [fullChannel, setFullChannel] = useState<PaymentChannel>("INSTAPAY");
  const [copiedTarget, setCopiedTarget] = useState(false);

  const [receiptDataUrl, setReceiptDataUrl] = useState<string>("");
  const [receiptName, setReceiptName] = useState<string>("");
  const [transactionRef, setTransactionRef] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    total: number;
    amountDueNow: number;
    remainderCOD: number;
    phone: string;
    customerName: string;
  } | null>(null);
  const [copiedOrderNum, setCopiedOrderNum] = useState(false);

  const paymentChannel: PaymentChannel =
    paymentOption === "INSTAPAY_DEPOSIT"
      ? "INSTAPAY"
      : paymentOption === "WALLET_DEPOSIT"
      ? "WALLET"
      : fullChannel;
  const paymentPlan: PaymentPlan =
    paymentOption === "FULL" ? "FULL" : "DEPOSIT_COD";

  const quote = calculateQuote(
    {
      items,
      governorate,
      couponCode: appliedCoupon,
      usePoints: isLoggedIn && usePoints,
      userPointsBalance: isLoggedIn ? customer.pointsBalance : 0,
      paymentChannel,
      paymentPlan,
    },
    { products, discounts, coupons, shippingZones, settings }
  );

  const coveredZones = shippingZones.filter((z) => z.isCovered);
  const codAllowed = quote.shippingZone?.codAvailable ?? true;

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(true);
      setTimeout(() => setCopiedTarget(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("يرجى رفع صورة فقط (JPG أو PNG).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("الحد الأقصى لحجم صورة الإيصال هو ٥ ميجابايت.");
      return;
    }
    setFormError(null);
    setReceiptName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setReceiptDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (confirmedOrder) {
    const waText = [
      `أهلاً Koroshina 💜`,
      `قمت بتأكيد طلب رقم ${confirmedOrder.orderNumber}`,
      `الاسم: ${confirmedOrder.customerName}`,
      `الإجمالي: ${formatEGP(confirmedOrder.total)}`,
      `المحوّل الآن: ${formatEGP(confirmedOrder.amountDueNow)}`,
      confirmedOrder.remainderCOD > 0
        ? `الباقي عند الاستلام: ${formatEGP(confirmedOrder.remainderCOD)}`
        : `تم الدفع بالكامل`,
    ].join("\n");

    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:py-14">
        <div className="rounded-3xl border-2 border-emerald-200 bg-surface p-6 text-center shadow-xl sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
          </div>

          <h1 className="mt-4 text-2xl font-extrabold text-ink">
            تم استلام طلبك بنجاح! 💜
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            طلبك الآن في حالة{" "}
            <strong className="text-amber-700">بانتظار مراجعة العربون</strong>،
            وسنتواصل معكِ فور التأكيد.
          </p>

          {/* Order Number Box with Copy */}
          <div className="mt-5 rounded-2xl border border-gold/60 bg-gold-light/60 p-4">
            <div className="text-xs font-bold text-muted">رقم الطلب الخاص بكِ</div>
            <div className="mt-1 flex items-center justify-center gap-3">
              <span
                className="text-2xl font-extrabold tracking-wider text-plum"
                dir="ltr"
              >
                {confirmedOrder.orderNumber}
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      confirmedOrder.orderNumber
                    );
                    setCopiedOrderNum(true);
                    setTimeout(() => setCopiedOrderNum(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-purple px-3 py-1.5 text-xs font-bold text-white"
              >
                {copiedOrderNum ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    تم النسخ
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    نسخ
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap justify-center gap-4 border-t border-gold/30 pt-3 text-xs font-bold text-ink">
              <span>الإجمالي: {formatEGP(confirmedOrder.total)}</span>
              <span>المحوّل: {formatEGP(confirmedOrder.amountDueNow)}</span>
              {confirmedOrder.remainderCOD > 0 && (
                <span>
                  عند الاستلام: {formatEGP(confirmedOrder.remainderCOD)}
                </span>
              )}
            </div>
          </div>

          {/* Guest vs Logged-in helper note */}
          {!isLoggedIn ? (
            <p className="mt-4 rounded-xl bg-cream px-4 py-2.5 text-xs font-semibold text-muted">
              احتفظي برقم الطلب (<strong dir="ltr">{confirmedOrder.orderNumber}</strong>)
              ورقم موبايلك (<strong dir="ltr">{confirmedOrder.phone}</strong>) لمتابعة
              حالة طلبك في أي وقت من صفحة تتبع الطلب.
            </p>
          ) : (
            <p className="mt-4 rounded-xl bg-purple/5 px-4 py-2.5 text-xs font-semibold text-purple">
              تم ربط الطلب بحسابك ✨ يمكنك متابعته في أي وقت من صفحة «طلباتي» في
              حسابك، وستُضاف نقاط الولاء تلقائياً عند التسليم.
            </p>
          )}

          {/* Action Buttons */}
          <div className="mt-6 flex flex-col gap-2.5">
            {isLoggedIn ? (
              <Link
                href="/account"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-plum"
              >
                <User className="h-4 w-4" />
                <span>تابعي طلبك من حسابك على طول</span>
              </Link>
            ) : (
              <Link
                href={`/track-order?order=${encodeURIComponent(
                  confirmedOrder.orderNumber
                )}&phone=${encodeURIComponent(confirmedOrder.phone)}`}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-plum"
              >
                <PackageSearch className="h-4 w-4" />
                <span>تتبع طلبك الآن</span>
              </Link>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <a
                href={buildWhatsAppLink(settings.whatsappNumber, waText)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-extrabold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                <span>تابعي عبر واتساب</span>
              </a>
              <Link
                href={`/track-order?order=${encodeURIComponent(
                  confirmedOrder.orderNumber
                )}&phone=${encodeURIComponent(confirmedOrder.phone)}`}
                className="flex items-center justify-center gap-2 rounded-xl border border-purple/30 bg-surface py-3 text-sm font-bold text-purple transition hover:bg-cream"
              >
                <PackageSearch className="h-4 w-4" />
                <span>صفحة تتبع الطلب</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (settings.storePaused) {
      setFormError(settings.pauseMessage);
      return;
    }
    if (quote.lines.length === 0) {
      setFormError("السلة فارغة.");
      return;
    }
    if (quote.errors.length > 0) {
      setFormError(quote.errors[0]);
      return;
    }
    if (!customerName.trim()) {
      setFormError("يرجى كتابة الاسم الكامل.");
      return;
    }
    if (!isValidEgyptPhone(phone)) {
      setFormError("يرجى إدخال رقم موبايل مصري صحيح يبدأ بـ 01 (١١ رقم).");
      return;
    }
    if (!addressLine.trim()) {
      setFormError("يرجى كتابة العنوان بالتفصيل.");
      return;
    }
    if (!receiptDataUrl) {
      setFormError("رفع صورة إيصال التحويل (سكرين شوت) إجباري لتأكيد الطلب.");
      return;
    }
    if (!termsAccepted) {
      setFormError("يرجى الموافقة على الشروط والأحكام وسياسة الاسترجاع.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          customerName: customerName.trim(),
          phone: normalizeEgyptPhone(phone),
          governorate,
          addressLine: addressLine.trim(),
          customerNotes: customerNotes.trim() || undefined,
          couponCode: appliedCoupon || undefined,
          usePoints: isLoggedIn && usePoints,
          paymentChannel,
          paymentPlan: codAllowed ? paymentPlan : "FULL",
          receiptDataUrl,
          transactionRef: transactionRef.trim() || undefined,
          termsAccepted: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const msg: string = data.error ?? "تعذر تأكيد الطلب حالياً.";
        if (msg.includes("كود الخصم")) {
          setAppliedCoupon("");
          setCouponInput("");
        }
        setFormError(msg);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const snapshot = {
        orderNumber: String(data.orderNumber),
        total: quote.total,
        amountDueNow: quote.amountDueNow,
        remainderCOD: quote.remainderCOD,
        phone: normalizeEgyptPhone(phone),
        customerName: customerName.trim(),
      };
      setConfirmedOrder(snapshot);
      clearCart();
      window.scrollTo({ top: 0, behavior: "smooth" });
      void hydrateFromServer();
    } catch {
      setFormError("حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى.");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const waText = [
      `أهلاً Koroshina 💜`,
      `قمت بتأكيد طلب رقم ${confirmedOrder.orderNumber}`,
      `الاسم: ${confirmedOrder.customerName}`,
      `الإجمالي: ${formatEGP(confirmedOrder.total)}`,
      `المحوّل الآن: ${formatEGP(confirmedOrder.amountDueNow)}`,
      confirmedOrder.remainderCOD > 0
        ? `الباقي عند الاستلام: ${formatEGP(confirmedOrder.remainderCOD)}`
        : `تم الدفع بالكامل`,
    ].join("\n");

    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:py-14">
        <div className="rounded-3xl border-2 border-emerald-200 bg-surface p-6 text-center shadow-xl sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
          </div>

          <h1 className="mt-4 text-2xl font-extrabold text-ink">
            تم استلام طلبك بنجاح! 💜
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            طلبك الآن في حالة{" "}
            <strong className="text-amber-700">بانتظار مراجعة العربون</strong>،
            وسنتواصل معكِ فور التأكيد.
          </p>

          {/* Order Number Box with Copy */}
          <div className="mt-5 rounded-2xl border border-gold/60 bg-gold-light/60 p-4">
            <div className="text-xs font-bold text-muted">رقم الطلب الخاص بكِ</div>
            <div className="mt-1 flex items-center justify-center gap-3">
              <span
                className="text-2xl font-extrabold tracking-wider text-plum"
                dir="ltr"
              >
                {confirmedOrder.orderNumber}
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      confirmedOrder.orderNumber
                    );
                    setCopiedOrderNum(true);
                    setTimeout(() => setCopiedOrderNum(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-purple px-3 py-1.5 text-xs font-bold text-white"
              >
                {copiedOrderNum ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    تم النسخ
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    نسخ
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap justify-center gap-4 border-t border-gold/30 pt-3 text-xs font-bold text-ink">
              <span>الإجمالي: {formatEGP(confirmedOrder.total)}</span>
              <span>المحوّل: {formatEGP(confirmedOrder.amountDueNow)}</span>
              {confirmedOrder.remainderCOD > 0 && (
                <span>
                  عند الاستلام: {formatEGP(confirmedOrder.remainderCOD)}
                </span>
              )}
            </div>
          </div>

          {/* Guest vs Logged-in helper note */}
          {!isLoggedIn ? (
            <p className="mt-4 rounded-xl bg-cream px-4 py-2.5 text-xs font-semibold text-muted">
              احتفظي برقم الطلب (<strong dir="ltr">{confirmedOrder.orderNumber}</strong>)
              ورقم موبايلك (<strong dir="ltr">{confirmedOrder.phone}</strong>) لمتابعة
              حالة طلبك في أي وقت من صفحة تتبع الطلب.
            </p>
          ) : (
            <p className="mt-4 rounded-xl bg-purple/5 px-4 py-2.5 text-xs font-semibold text-purple">
              تم ربط الطلب بحسابك ✨ يمكنك متابعته في أي وقت من صفحة «طلباتي» في
              حسابك، وستُضاف نقاط الولاء تلقائياً عند التسليم.
            </p>
          )}

          {/* Action Buttons */}
          <div className="mt-6 flex flex-col gap-2.5">
            {isLoggedIn ? (
              <Link
                href="/account"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-plum"
              >
                <User className="h-4 w-4" />
                <span>تابعي طلبك من حسابك على طول</span>
              </Link>
            ) : (
              <Link
                href={`/track-order?order=${encodeURIComponent(
                  confirmedOrder.orderNumber
                )}&phone=${encodeURIComponent(confirmedOrder.phone)}`}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-plum"
              >
                <PackageSearch className="h-4 w-4" />
                <span>تتبع طلبك الآن</span>
              </Link>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <a
                href={buildWhatsAppLink(settings.whatsappNumber, waText)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-extrabold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                <span>تابعي عبر واتساب</span>
              </a>
              <Link
                href={`/track-order?order=${encodeURIComponent(
                  confirmedOrder.orderNumber
                )}&phone=${encodeURIComponent(confirmedOrder.phone)}`}
                className="flex items-center justify-center gap-2 rounded-xl border border-purple/30 bg-surface py-3 text-sm font-bold text-purple transition hover:bg-cream"
              >
                <PackageSearch className="h-4 w-4" />
                <span>صفحة تتبع الطلب</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (settings.storePaused) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14">
        <div className="rounded-3xl border-2 border-amber-300 bg-amber-50 p-7 text-center shadow-xs sm:p-9">
          <PauseCircle className="mx-auto h-12 w-12 text-amber-700" />
          <h1 className="mt-3 text-xl font-extrabold text-amber-950 sm:text-2xl">
            استقبال الطلبات متوقف مؤقتاً
          </h1>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-amber-900">
            {settings.pauseMessage ||
              "نستقبل الطلبات الجديدة قريباً جداً، شكراً لصبرك 💜"}
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={buildWhatsAppLink(
                settings.whatsappNumber,
                "أهلاً Koroshina 💜 حابة أستفسر عن موعد فتح الطلبات الجديدة"
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              تواصلي معنا عبر واتساب
            </a>
            <Link
              href="/shop"
              className="inline-flex items-center justify-center rounded-full border border-purple/30 bg-surface px-6 py-3 text-sm font-bold text-purple transition hover:bg-cream"
            >
              العودة للمتجر
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-purple/50" />
        <h1 className="mt-4 text-xl font-extrabold text-ink">
          لا توجد منتجات لإتمام الطلب
        </h1>
        <Link
          href="/shop"
          className="mt-5 inline-block rounded-xl bg-purple px-6 py-3 text-sm font-bold text-white"
        >
          تصفحي المتجر
        </Link>
      </div>
    );
  }

  const transferDestination =
    paymentChannel === "INSTAPAY"
      ? {
          label: "InstaPay",
          value: settings.instapayHandle,
          holder: settings.instapayAccountName,
        }
      : {
          label: settings.walletType,
          value: settings.walletNumber,
          holder: settings.walletAccountName,
        };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-3xl space-y-5 px-4 pb-28 pt-5 sm:px-6 lg:pb-12"
    >
      <div className="text-center">
        <h1 className="text-2xl font-extrabold text-ink">إتمام الطلب</h1>
        <p className="mt-1 text-xs text-muted">
          راجعي طلبك واختاري طريقة الدفع المناسبة لكِ
        </p>
      </div>

      {formError && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* 1. Order Summary + Promo + Loyalty */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs">
        <div className="mb-4 flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-purple" />
          <h2 className="text-base font-extrabold text-ink">ملخص الطلب</h2>
        </div>

        <div className="space-y-3 border-b border-border pb-4">
          {quote.lines.map((line) => (
            <div key={line.key} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border bg-cream">
                  <Image
                    src={line.image}
                    alt={line.productName}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
                <div>
                  <div className="text-sm font-bold text-ink">
                    {line.productName} × {toArabicDigits(line.quantity)}
                  </div>
                  <div className="text-xs text-muted">
                    {[line.colorLabel, line.sizeLabel, line.customName && `اسم: ${line.customName}`]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                </div>
              </div>
              <span className="shrink-0 text-sm font-bold text-ink">
                {formatEGP(line.lineSubtotal)}
              </span>
            </div>
          ))}
        </div>

        {/* Promo code */}
        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value)}
            placeholder="أدخلي كود الخصم (مثال: KORO50)"
            className="flex-1 rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
          />
          {appliedCoupon ? (
            <button
              type="button"
              onClick={() => {
                setAppliedCoupon("");
                setCouponInput("");
              }}
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
            >
              إزالة الكود
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAppliedCoupon(couponInput.trim())}
              className="rounded-xl bg-purple px-5 py-2.5 text-sm font-bold text-white transition hover:bg-plum"
            >
              تطبيق
            </button>
          )}
        </div>
        {quote.couponMessage && (
          <p className="mt-2 text-xs font-bold text-purple">
            {quote.couponMessage}
          </p>
        )}

        {/* Integrated Loyalty Points Toggle (per ref-4.jpeg) */}
        <div className="mt-4">
          {isLoggedIn ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold/60 bg-gold-light/70 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-bold text-plum sm:text-sm">
                <Sparkles className="h-4 w-4 shrink-0 text-gold" />
                <span>
                  استبدال نقاطك ({toArabicDigits(quote.maxRedeemablePoints)} نقطة ={" "}
                  {formatEGP(
                    quote.maxRedeemablePoints * settings.pointValuePiasters
                  )}
                  )
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={usePoints}
                disabled={quote.maxRedeemablePoints === 0}
                onClick={() => setUsePoints((v) => !v)}
                className={cn(
                  "relative h-7 w-12 shrink-0 rounded-full transition",
                  usePoints ? "bg-purple" : "bg-stone-300"
                )}
              >
                <span
                  className={cn(
                    "absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all",
                    usePoints ? "start-1" : "end-1"
                  )}
                />
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 rounded-2xl border border-gold/50 bg-gold-light/50 px-4 py-3 text-xs font-bold text-plum sm:flex-row sm:items-center sm:justify-between">
              <span>
                ✨ سجّلي دخول بحساب جوجل واكسبي{" "}
                {toArabicDigits(quote.estimatedPointsToEarn)} نقطة على هذا الطلب!
              </span>
              <GoogleSignInButton
                callbackUrl="/checkout"
                className="w-auto shrink-0 py-2 text-xs"
              />
            </div>
          )}
        </div>

        {/* Totals */}
        <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between text-muted">
            <span>المجموع الفرعي</span>
            <span>{formatEGP(quote.subtotal)}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>
              الشحن ({governorate})
              {quote.qualifiesForFreeShipping && (
                <span className="ms-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  شحن مجاني 🎉
                </span>
              )}
            </span>
            <span>
              {quote.qualifiesForFreeShipping
                ? "مجاناً"
                : formatEGP(quote.shippingCharged)}
            </span>
          </div>
          {quote.discountTotal > 0 && (
            <div className="flex justify-between font-bold text-emerald-700">
              <span>{quote.discountLabel}</span>
              <span>- {formatEGP(quote.discountTotal)}</span>
            </div>
          )}
          {quote.pointsValue > 0 && (
            <div className="flex justify-between font-bold text-gold">
              <span>خصم النقاط ({toArabicDigits(quote.pointsRedeemed)} نقطة)</span>
              <span>- {formatEGP(quote.pointsValue)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-3 text-lg font-extrabold text-ink">
            <span>الإجمالي</span>
            <span className="text-purple">{formatEGP(quote.total)}</span>
          </div>
        </div>
      </section>

      {/* 2. Delivery Info */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs">
        <div className="mb-4 flex items-center gap-2">
          <MapPin className="h-5 w-5 text-purple" />
          <h2 className="text-base font-extrabold text-ink">بيانات التوصيل</h2>
        </div>

        {isLoggedIn && customer.addresses.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {customer.addresses.map((addr) => (
              <button
                key={addr.id}
                type="button"
                onClick={() => {
                  setCustomerName(addr.recipientName);
                  setPhone(addr.phone);
                  setGovernorate(addr.governorate);
                  setAddressLine(
                    `${addr.area ? addr.area + " - " : ""}${addr.line}`
                  );
                }}
                className="rounded-full border border-purple/30 bg-purple/5 px-3.5 py-1.5 text-xs font-bold text-purple hover:bg-purple hover:text-white"
              >
                استخدام عنوان: {addr.label} ({addr.governorate})
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              الاسم الكامل *
            </label>
            <input
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="مثال: فاطمة أحمد"
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              رقم الموبايل (واتساب) *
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
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              المحافظة *
            </label>
            <select
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-purple"
            >
              {coveredZones.map((z) => (
                <option key={z.id} value={z.governorate}>
                  {z.governorate} ({formatEGP(z.fee)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              العنوان بالتفصيل *
            </label>
            <input
              required
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="المدينة، اسم الشارع، رقم المبنى والدور..."
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
            />
          </div>
        </div>

        <div className="mt-3">
          <input
            value={customerNotes}
            onChange={(e) => setCustomerNotes(e.target.value)}
            placeholder="ملاحظات إضافية للمندوب (اختياري)"
            className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
          />
        </div>
      </section>

      {/* 3. Payment Method + Receipt Upload */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs">
        <div className="mb-4 flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-purple" />
          <h2 className="text-base font-extrabold text-ink">طريقة الدفع</h2>
        </div>

        <div className="space-y-2.5">
          {/* Option 1: InstaPay Deposit + COD */}
          {codAllowed && (
            <label
              className={cn(
                "flex cursor-pointer items-start justify-between gap-3 rounded-2xl border p-4 transition",
                paymentOption === "INSTAPAY_DEPOSIT"
                  ? "border-purple bg-purple/5 ring-1 ring-purple"
                  : "border-border bg-cream/40"
              )}
            >
              <div>
                <div className="text-sm font-extrabold text-ink">
                  عربون InstaPay + الباقي عند الاستلام
                </div>
                <div className="mt-1 text-xs font-semibold text-muted">
                  المطلوب الآن:{" "}
                  <strong className="text-purple">
                    {formatEGP(quote.depositAmount)}
                  </strong>{" "}
                  • الباقي{" "}
                  <strong className="text-ink">
                    {formatEGP(Math.max(0, quote.total - quote.depositAmount))}
                  </strong>{" "}
                  عند الاستلام
                </div>
              </div>
              <input
                type="radio"
                name="payOption"
                checked={paymentOption === "INSTAPAY_DEPOSIT"}
                onChange={() => setPaymentOption("INSTAPAY_DEPOSIT")}
                className="mt-1 h-4 w-4 accent-purple"
              />
            </label>
          )}

          {/* Option 2: Vodafone Cash Deposit + COD (per Q3) */}
          {codAllowed && (
            <label
              className={cn(
                "flex cursor-pointer items-start justify-between gap-3 rounded-2xl border p-4 transition",
                paymentOption === "WALLET_DEPOSIT"
                  ? "border-purple bg-purple/5 ring-1 ring-purple"
                  : "border-border bg-cream/40"
              )}
            >
              <div>
                <div className="text-sm font-extrabold text-ink">
                  عربون فودافون كاش (Vodafone Cash) + الباقي عند الاستلام
                </div>
                <div className="mt-1 text-xs font-semibold text-muted">
                  المطلوب الآن:{" "}
                  <strong className="text-purple">
                    {formatEGP(quote.depositAmount)}
                  </strong>{" "}
                  • الباقي{" "}
                  <strong className="text-ink">
                    {formatEGP(Math.max(0, quote.total - quote.depositAmount))}
                  </strong>{" "}
                  عند الاستلام
                </div>
              </div>
              <input
                type="radio"
                name="payOption"
                checked={paymentOption === "WALLET_DEPOSIT"}
                onChange={() => setPaymentOption("WALLET_DEPOSIT")}
                className="mt-1 h-4 w-4 accent-purple"
              />
            </label>
          )}

          {/* Option 3: Full Payment via InstaPay or Wallet */}
          <label
            className={cn(
              "flex cursor-pointer items-start justify-between gap-3 rounded-2xl border p-4 transition",
              paymentOption === "FULL" || !codAllowed
                ? "border-purple bg-purple/5 ring-1 ring-purple"
                : "border-border bg-cream/40"
            )}
          >
            <div className="flex-1">
              <div className="text-sm font-extrabold text-ink">
                دفع المبلغ بالكامل عبر InstaPay أو المحفظة (
                {formatEGP(quote.total)})
              </div>
              <div className="mt-1 text-xs text-muted">
                بدون أي مبالغ عند الاستلام
              </div>
              {(paymentOption === "FULL" || !codAllowed) && (
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFullChannel("INSTAPAY")}
                    className={cn(
                      "rounded-lg px-3 py-1 text-xs font-bold",
                      fullChannel === "INSTAPAY"
                        ? "bg-purple text-white"
                        : "bg-surface text-ink border border-border"
                    )}
                  >
                    InstaPay
                  </button>
                  <button
                    type="button"
                    onClick={() => setFullChannel("WALLET")}
                    className={cn(
                      "rounded-lg px-3 py-1 text-xs font-bold",
                      fullChannel === "WALLET"
                        ? "bg-purple text-white"
                        : "bg-surface text-ink border border-border"
                    )}
                  >
                    Vodafone Cash
                  </button>
                </div>
              )}
            </div>
            <input
              type="radio"
              name="payOption"
              checked={paymentOption === "FULL" || !codAllowed}
              onChange={() => setPaymentOption("FULL")}
              className="mt-1 h-4 w-4 accent-purple"
            />
          </label>
        </div>

        {/* Copyable Handle Box */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/50 bg-gold-light/60 px-4 py-3">
          <div>
            <div className="text-[11px] font-bold text-muted">
              التحويل إلى ({transferDestination.label}) •{" "}
              {transferDestination.holder}
            </div>
            <div className="mt-0.5 text-base font-extrabold text-plum" dir="ltr">
              {transferDestination.value}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(transferDestination.value)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-purple px-4 py-2 text-xs font-bold text-white transition hover:bg-plum"
          >
            {copiedTarget ? (
              <>
                <Check className="h-3.5 w-3.5" />
                تم النسخ
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                نسخ
              </>
            )}
          </button>
        </div>

        {/* Receipt Screenshot Upload */}
        <div className="mt-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gold/80 bg-cream/60 p-5 text-center transition hover:bg-gold-light/30">
            <Upload className="h-7 w-7 text-gold" />
            <span className="mt-2 text-sm font-extrabold text-ink">
              {receiptName
                ? `تم اختيار: ${receiptName}`
                : "ارفعي صورة إيصال التحويل (سكرين شوت) *"}
            </span>
            <span className="mt-1 text-xs text-muted">
              صيغة JPG أو PNG • حد أقصى ٥ ميجابايت
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleReceiptChange}
              className="hidden"
            />
          </label>

          {receiptDataUrl && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5">
              <img
                src={receiptDataUrl}
                alt="معاينة الإيصال"
                className="h-14 w-14 rounded-lg object-cover"
              />
              <div className="text-xs font-bold text-emerald-800">
                تم إرفاق صورة الإيصال بنجاح ✓
              </div>
            </div>
          )}
        </div>

        {/* Optional transaction reference */}
        <div className="mt-3">
          <input
            value={transactionRef}
            onChange={(e) => setTransactionRef(e.target.value)}
            placeholder="رقم العملية / المرجع (اختياري)"
            className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
          />
        </div>

        {/* Mandatory Legal Notice */}
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs font-semibold leading-relaxed text-amber-900">
          ⚠️ {DEPOSIT_LEGAL_NOTICE}
        </div>

        {/* Mandatory Terms Checkbox */}
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs font-semibold text-ink">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-purple"
          />
          <span>
            أوافق على{" "}
            <Link
              href="/policies/terms"
              target="_blank"
              className="font-bold text-purple underline"
            >
              الشروط والأحكام
            </Link>{" "}
            و{" "}
            <Link
              href="/policies/returns"
              target="_blank"
              className="font-bold text-purple underline"
            >
              سياسة الاسترجاع والإلغاء
            </Link>
            .
          </span>
        </label>
      </section>

      {/* Submit button */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 p-3 backdrop-blur-md lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <button
          type="submit"
          disabled={settings.storePaused || submitting}
          className="mx-auto flex w-full max-w-3xl items-center justify-center gap-2 rounded-2xl bg-purple py-4 text-base font-extrabold text-white shadow-lg transition hover:bg-plum disabled:bg-stone-400"
        >
          <Send className="h-5 w-5" />
          <span>
            {submitting
              ? "جاري رفع الإيصال وتأكيد الطلب..."
              : `تأكيد الطلب وإرسال الإيصال (${formatEGP(quote.amountDueNow)})`}
          </span>
        </button>
      </div>
    </form>
  );
}
