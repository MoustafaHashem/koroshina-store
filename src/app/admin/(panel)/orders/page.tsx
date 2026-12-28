"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Download,
  FileText,
  MessageCircle,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { calculateQuote } from "@/lib/pricing";
import { ALLOWED_TRANSITIONS, ORDER_STATUS_META } from "@/lib/status";
import { buildAdminStatusWhatsApp, buildWhatsAppLink } from "@/lib/whatsapp";
import {
  cn,
  formatArabicDateTime,
  formatEGP,
  normalizeEgyptPhone,
  toArabicDigits,
} from "@/lib/format";
import type { Order, OrderSource, OrderStatus } from "@/types/domain";

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const orders = useAppStore((s) => s.orders);
  const products = useAppStore((s) => s.products);
  const discounts = useAppStore((s) => s.discounts);
  const coupons = useAppStore((s) => s.coupons);
  const shippingZones = useAppStore((s) => s.shippingZones);
  const settings = useAppStore((s) => s.settings);
  const transitionOrderStatus = useAppStore((s) => s.transitionOrderStatus);
  const placeOrder = useAppStore((s) => s.placeOrder);

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    searchParams.get("selected") ?? orders[0]?.id ?? null
  );
  const [noteInput, setNoteInput] = useState("");
  const [trackingInput, setTrackingInput] = useState("");

  // Manual order modal state
  const [manualOpen, setManualOpen] = useState(searchParams.get("new") === "1");
  const [mName, setMName] = useState("");
  const [mPhone, setMPhone] = useState("");
  const [mGov, setMGov] = useState("القاهرة");
  const [mAddr, setMAddr] = useState("");
  const [mSource, setMSource] = useState<OrderSource>("WHATSAPP");
  const [mProductId, setMProductId] = useState(products[0]?.id ?? "");
  const [mQty, setMQty] = useState(1);

  const filtered = orders.filter((o) => {
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.includes(q)
      );
    }
    return true;
  });

  const selected: Order | undefined = orders.find((o) => o.id === selectedId);

  const handleExportCsv = () => {
    const header = [
      "رقم الطلب",
      "التاريخ",
      "العميل",
      "الموبايل",
      "المحافظة",
      "الإجمالي (ج.م)",
      "العربون (ج.م)",
      "المتبقي (ج.م)",
      "الحالة",
      "المصدر",
    ];
    const rows = filtered.map((o) => [
      o.orderNumber,
      o.createdAt.slice(0, 10),
      o.customerName,
      o.phone,
      o.governorate,
      (o.total / 100).toFixed(0),
      (o.amountDueNow / 100).toFixed(0),
      (o.remainderCOD / 100).toFixed(0),
      ORDER_STATUS_META[o.status].label,
      o.source,
    ]);
    const csv =
      "\uFEFF" +
      [header, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `koroshina-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleManualCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === mProductId);
    if (!prod || !mName.trim() || !mPhone.trim()) return;

    const quote = calculateQuote(
      {
        items: [
          {
            key: `manual-${prod.id}`,
            productId: prod.id,
            colorOptionId: prod.options.find((o) => o.type === "COLOR")?.id,
            sizeOptionId: prod.options.find((o) => o.type === "SIZE")?.id,
            quantity: mQty,
          },
        ],
        governorate: mGov,
        paymentChannel: "INSTAPAY",
        paymentPlan: "DEPOSIT_COD",
      },
      { products, discounts, coupons, shippingZones, settings }
    );

    const created = placeOrder({
      source: mSource,
      customerName: mName.trim(),
      phone: normalizeEgyptPhone(mPhone),
      governorate: mGov,
      addressLine: mAddr.trim() || "طلب يدوي عبر المحادثة",
      items: quote.lines.map((l, idx) => ({
        id: `oi-m-${Date.now()}-${idx}`,
        productId: l.productId,
        productName: l.productName,
        productCode: l.productCode,
        image: l.image,
        colorLabel: l.colorLabel,
        sizeLabel: l.sizeLabel,
        unitBasePrice: l.unitBasePrice,
        optionsDelta: l.optionsDelta,
        unitPrice: l.unitPrice,
        unitDiscount: l.unitAutoDiscount,
        quantity: l.quantity,
        lineTotal: l.lineSubtotal,
        fulfillment: l.fulfillment,
        materialsCostPerUnit: l.materialsCostPerUnit,
      })),
      subtotal: quote.subtotal,
      discountTotal: quote.discountTotal,
      discountSource: quote.discountSource,
      discountLabel: quote.discountLabel,
      pointsRedeemed: 0,
      pointsValue: 0,
      shippingZoneFee: quote.shippingZoneFee,
      shippingCharged: quote.shippingCharged,
      total: quote.total,
      depositAmount: quote.depositAmount,
      amountDueNow: quote.amountDueNow,
      remainderCOD: quote.remainderCOD,
      paymentChannel: "INSTAPAY",
      paymentPlan: "DEPOSIT_COD",
      status: "CONFIRMED",
      depositForfeited: false,
      pointsEarnRate: settings.loyaltyEarnPercent,
      pointsEarned: 0,
      pointsAwarded: false,
      stockReleased: false,
      termsAcceptedAt: new Date().toISOString(),
      termsVersion: 1,
    });

    setSelectedId(created.id);
    setManualOpen(false);
    setMName("");
    setMPhone("");
    setMAddr("");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-ink">إدارة الطلبات</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:border-purple"
          >
            <Download className="h-4 w-4 text-purple" />
            تصدير Excel/CSV
          </button>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-purple px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-plum"
          >
            <Plus className="h-4 w-4" />
            أوردر يدوي
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الطلب (KORO-1001) أو اسم العميلة أو الموبايل..."
            className="w-full rounded-xl border border-border bg-surface py-2 pe-3 ps-9 text-sm outline-none focus:border-purple"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-bold outline-none focus:border-purple"
        >
          <option value="ALL">كل الحالات ({toArabicDigits(orders.length)})</option>
          {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_META[st].label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Orders List */}
        <div className="space-y-2.5 lg:col-span-5">
          {filtered.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                setSelectedId(o.id);
              }}
              className={cn(
                "w-full rounded-2xl border p-4 text-start transition",
                selectedId === o.id
                  ? "border-purple bg-surface ring-1 ring-purple"
                  : "border-border bg-surface/80 hover:border-purple/40"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-plum" dir="ltr">
                  {o.orderNumber}
                </span>
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold",
                    ORDER_STATUS_META[o.status].bg,
                    ORDER_STATUS_META[o.status].color
                  )}
                >
                  {ORDER_STATUS_META[o.status].label}
                </span>
              </div>
              <div className="mt-1.5 text-sm font-bold text-ink">
                {o.customerName}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-muted">
                <span>
                  {o.governorate} • {o.source}
                </span>
                <span className="font-extrabold text-purple">
                  {formatEGP(o.total)}
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Selected Order Details */}
        <div className="lg:col-span-7">
          {!selected ? (
            <div className="rounded-3xl border border-border bg-surface p-10 text-center text-sm text-muted">
              اختاري طلباً من القائمة لعرض تفاصيله
            </div>
          ) : (
            <div className="space-y-4 rounded-3xl border border-border bg-surface p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold text-plum" dir="ltr">
                      {selected.orderNumber}
                    </h2>
                    <span
                      className={cn(
                        "rounded-full border px-3 py-0.5 text-xs font-extrabold",
                        ORDER_STATUS_META[selected.status].bg,
                        ORDER_STATUS_META[selected.status].color
                      )}
                    >
                      {ORDER_STATUS_META[selected.status].label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {formatArabicDateTime(selected.createdAt)} • المصدر:{" "}
                    {selected.source}
                  </p>
                </div>

                <div className="flex gap-2">
                  <Link
                    href={`/admin/invoice/${selected.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-purple/30 bg-purple/5 px-3 py-2 text-xs font-bold text-purple hover:bg-purple/10"
                  >
                    <FileText className="h-4 w-4" />
                    فاتورة PDF عربية
                  </Link>
                  <a
                    href={buildWhatsAppLink(
                      selected.phone,
                      buildAdminStatusWhatsApp(selected)
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-4 w-4" />
                    واتساب
                  </a>
                </div>
              </div>

              {/* Customer & Address */}
              <div className="grid gap-3 rounded-2xl bg-cream p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-muted">العميلة: </span>
                  <strong className="text-ink">{selected.customerName}</strong>
                </div>
                <div>
                  <span className="text-muted">الموبايل: </span>
                  <strong className="text-ink" dir="ltr">
                    {selected.phone}
                  </strong>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted">العنوان: </span>
                  <strong className="text-ink">
                    {selected.governorate} — {selected.addressLine}
                  </strong>
                </div>
              </div>

              {/* Items */}
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-muted">المنتجات</h3>
                {selected.items.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between rounded-xl border border-border p-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-ink">
                        {it.productName} × {toArabicDigits(it.quantity)}
                      </div>
                      <div className="text-muted">
                        {[
                          it.colorLabel,
                          it.sizeLabel,
                          it.customName && `اسم: ${it.customName}`,
                          it.fulfillment === "MADE_TO_ORDER"
                            ? "تصنيع بالطلب"
                            : "جاهز للشحن",
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </div>
                    </div>
                    <span className="font-extrabold text-purple">
                      {formatEGP(it.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Internal Financial Breakdown (Admin only) */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-gold/40 bg-gold-light/40 p-3.5 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-muted">الإجمالي</div>
                  <div className="font-extrabold text-ink">
                    {formatEGP(selected.total)}
                  </div>
                </div>
                <div>
                  <div className="text-muted">العربون المحسوب</div>
                  <div className="font-extrabold text-purple">
                    {formatEGP(selected.depositAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-muted">الشحن</div>
                  <div className="font-bold text-ink">
                    {formatEGP(selected.shippingCharged)}
                  </div>
                </div>
                <div>
                  <div className="text-muted">عند الاستلام</div>
                  <div className="font-extrabold text-plum">
                    {formatEGP(selected.remainderCOD)}
                  </div>
                </div>
              </div>

              {/* Receipt Viewer */}
              {selected.receiptDataUrl && (
                <div>
                  <h3 className="mb-2 text-xs font-extrabold text-muted">
                    إيصال التحويل ({selected.paymentChannel}
                    {selected.transactionRef ? ` • ${selected.transactionRef}` : ""})
                  </h3>
                  <img
                    src={selected.receiptDataUrl}
                    alt="إيصال التحويل"
                    className="max-h-56 rounded-2xl border border-border object-contain"
                  />
                </div>
              )}

              {/* Status Transitions */}
              {ALLOWED_TRANSITIONS[selected.status].length > 0 && (
                <div className="space-y-3 border-t border-border pt-4">
                  <h3 className="text-xs font-extrabold text-ink">
                    تحديث حالة الطلب
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="ملاحظة للتحديث (اختياري)"
                      className="rounded-xl border border-border bg-cream px-3 py-2 text-xs outline-none focus:border-purple"
                    />
                    {selected.status === "READY_TO_SHIP" && (
                      <input
                        value={trackingInput}
                        onChange={(e) => setTrackingInput(e.target.value)}
                        placeholder="رقم بوليصة الشحن"
                        className="rounded-xl border border-border bg-cream px-3 py-2 text-xs outline-none focus:border-purple"
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ALLOWED_TRANSITIONS[selected.status].map((nextSt) => (
                      <button
                        key={nextSt}
                        type="button"
                        onClick={() => {
                          transitionOrderStatus(
                            selected.id,
                            nextSt,
                            noteInput.trim() || undefined,
                            {
                              trackingNumber:
                                trackingInput.trim() || undefined,
                            }
                          );
                          setNoteInput("");
                          setTrackingInput("");
                        }}
                        className={cn(
                          "rounded-xl border px-3.5 py-2 text-xs font-extrabold transition hover:opacity-90",
                          ORDER_STATUS_META[nextSt].bg,
                          ORDER_STATUS_META[nextSt].color
                        )}
                      >
                        تحويل إلى: {ORDER_STATUS_META[nextSt].label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Status History */}
              <div className="border-t border-border pt-4">
                <h3 className="mb-2 text-xs font-extrabold text-muted">
                  سجل تغييرات الحالة
                </h3>
                <div className="space-y-1.5 text-xs">
                  {selected.history.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between rounded-lg bg-cream/70 px-3 py-2"
                    >
                      <span>
                        <strong>{ORDER_STATUS_META[h.toStatus].label}</strong>
                        {h.note ? ` — ${h.note}` : ""} ({h.actor})
                      </span>
                      <span className="text-[11px] text-muted">
                        {formatArabicDateTime(h.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Manual Order Modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-plum/45 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-extrabold text-ink">
                إنشاء أوردر يدوي (واتساب / إنستجرام)
              </h2>
              <button type="button" onClick={() => setManualOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleManualCreate} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder="اسم العميلة *"
                  className="rounded-xl border border-border bg-cream px-3 py-2 text-sm"
                />
                <input
                  required
                  dir="ltr"
                  value={mPhone}
                  onChange={(e) => setMPhone(e.target.value)}
                  placeholder="01xxxxxxxxx *"
                  className="rounded-xl border border-border bg-cream px-3 py-2 text-end text-sm"
                />
                <select
                  value={mGov}
                  onChange={(e) => setMGov(e.target.value)}
                  className="rounded-xl border border-border bg-cream px-3 py-2 text-sm"
                >
                  {shippingZones.map((z) => (
                    <option key={z.id} value={z.governorate}>
                      {z.governorate}
                    </option>
                  ))}
                </select>
                <select
                  value={mSource}
                  onChange={(e) => setMSource(e.target.value as OrderSource)}
                  className="rounded-xl border border-border bg-cream px-3 py-2 text-sm"
                >
                  <option value="WHATSAPP">واتساب</option>
                  <option value="INSTAGRAM">إنستجرام</option>
                  <option value="FACEBOOK">فيسبوك</option>
                  <option value="PHONE">مكالمة</option>
                </select>
              </div>
              <input
                value={mAddr}
                onChange={(e) => setMAddr(e.target.value)}
                placeholder="العنوان بالتفصيل"
                className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={mProductId}
                  onChange={(e) => setMProductId(e.target.value)}
                  className="col-span-2 rounded-xl border border-border bg-cream px-3 py-2 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatEGP(p.price)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={mQty}
                  onChange={(e) => setMQty(Number(e.target.value) || 1)}
                  className="rounded-xl border border-border bg-cream px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-purple py-3 text-sm font-extrabold text-white"
              >
                حفظ الأوردر اليدوي وتأكيده
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm">جاري التحميل...</div>}>
      <AdminOrdersContent />
    </Suspense>
  );
}
