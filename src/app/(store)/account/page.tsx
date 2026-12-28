"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Heart,
  LogIn,
  LogOut,
  MapPin,
  Package,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { ProductCard } from "@/components/store/ProductCard";
import { GoogleSignInButton } from "@/components/ui/GoogleSignInButton";
import { ORDER_STATUS_META } from "@/lib/status";
import {
  cn,
  formatArabicDate,
  formatEGP,
  toArabicDigits,
} from "@/lib/format";

type Tab = "orders" | "points" | "wishlist" | "addresses";

function AccountContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as Tab) || "orders";
  const [tab, setTab] = useState<Tab>(initialTab);

  const hydrated = useAppStore((s) => s.hydratedFromServer);
  const isLoggedIn = useAppStore((s) => s.isCustomerLoggedIn);
  const logoutCustomer = useAppStore((s) => s.logoutCustomer);
  const customer = useAppStore((s) => s.customer);
  const orders = useAppStore((s) => s.orders);
  const loyaltyTx = useAppStore((s) => s.loyaltyTransactions);
  const wishlist = useAppStore((s) => s.wishlist);
  const products = useAppStore((s) => s.products);
  const settings = useAppStore((s) => s.settings);
  const addAddress = useAppStore((s) => s.addAddress);
  const deleteAddress = useAppStore((s) => s.deleteAddress);
  const shippingZones = useAppStore((s) => s.shippingZones);

  const [newLabel, setNewLabel] = useState("");
  const [newGov, setNewGov] = useState("القاهرة");
  const [newLine, setNewLine] = useState("");

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-purple/20 border-t-purple" />
        <p className="mt-4 text-sm font-bold text-muted">
          جاري تحميل بيانات حسابك...
        </p>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple/10 text-purple">
            <LogIn className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-ink">
            أهلاً بكِ في Koroshina
          </h1>
          <p className="mt-2 text-sm text-muted">
            سجّلي الدخول بحساب Google لحفظ عناوينك، متابعة طلباتك، وكسب نقاط ولاء
            على كل طلب (١ نقطة = ١ ج.م).
          </p>
          <GoogleSignInButton
            callbackUrl="/account"
            className="mt-6 py-3.5"
          />
        </div>
      </div>
    );
  }

  const myOrders = orders.filter((o) => o.userId === customer.id);
  const favProducts = products.filter((p) => wishlist.includes(p.id));

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newLine.trim()) return;
    addAddress({
      label: newLabel.trim(),
      recipientName: customer.name,
      phone: customer.phone,
      governorate: newGov,
      line: newLine.trim(),
      isDefault: customer.addresses.length === 0,
    });
    setNewLabel("");
    setNewLine("");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header + Loyalty Card */}
      <div className="grid gap-4 md:grid-cols-12">
        <div className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-5 md:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-extrabold text-ink">
                أهلاً، {customer.name} 💜
              </h1>
              <p className="text-xs text-muted" dir="ltr">
                {customer.email}
              </p>
            </div>
            <button
              type="button"
              onClick={logoutCustomer}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              تسجيل الخروج
            </button>
          </div>
          <p className="mt-4 text-xs text-muted">
            ملاحظة: في مرحلة المعاينة يمكنك تجربة تسجيل الخروج والدخول لاختبار
            حالة الضيف والعميل المسجّل في صفحة إتمام الطلب.
          </p>
        </div>

        {/* Gold Loyalty Card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-plum via-purple to-plum p-5 text-white shadow-md md:col-span-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/20 px-3 py-1 text-xs font-bold text-gold-light">
              <Sparkles className="h-3.5 w-3.5 text-gold" />
              بطاقة نقاط Koroshina
            </span>
            <span className="text-xs text-white/75">١ نقطة = ١ ج.م</span>
          </div>
          <div className="mt-4 text-3xl font-extrabold">
            {toArabicDigits(customer.pointsBalance)} نقطة
          </div>
          <div className="mt-1 text-sm font-semibold text-gold-light">
            تساوي{" "}
            {formatEGP(customer.pointsBalance * settings.pointValuePiasters)} خصم
            مباشر على طلبك القادم
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ["orders", "طلباتي", Package],
            ["points", "سجل النقاط", Sparkles],
            ["wishlist", "المفضلة", Heart],
            ["addresses", "عناويني", MapPin],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition",
              tab === key
                ? "bg-purple text-white shadow-xs"
                : "border border-border bg-surface text-ink hover:border-purple"
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "orders" && (
        <div className="space-y-3">
          {myOrders.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-muted">
              لا توجد طلبات سابقة بعد.
            </div>
          ) : (
            myOrders.map((ord) => (
              <div
                key={ord.id}
                className="rounded-2xl border border-border bg-surface p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-extrabold text-plum" dir="ltr">
                      {ord.orderNumber}
                    </span>
                    <span className="ms-2 text-xs text-muted">
                      • {formatArabicDate(ord.createdAt)}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-bold",
                      ORDER_STATUS_META[ord.status].bg,
                      ORDER_STATUS_META[ord.status].color
                    )}
                  >
                    {ORDER_STATUS_META[ord.status].label}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-muted">
                    {ord.items.map((i) => i.productName).join("، ")}
                  </span>
                  <span className="font-extrabold text-purple">
                    {formatEGP(ord.total)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "points" && (
        <div className="space-y-2.5">
          {loyaltyTx.map((tx) => (
            <div
              key={tx.id}
              className="flex items-center justify-between rounded-2xl border border-border bg-surface p-4"
            >
              <div>
                <div className="text-sm font-bold text-ink">{tx.note}</div>
                <div className="text-xs text-muted">
                  {formatArabicDate(tx.createdAt)}
                </div>
              </div>
              <span
                className={cn(
                  "text-sm font-extrabold",
                  tx.points >= 0 ? "text-emerald-700" : "text-rose-700"
                )}
              >
                {tx.points >= 0 ? "+" : ""}
                {toArabicDigits(tx.points)} نقطة
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === "wishlist" && (
        <div>
          {favProducts.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-muted">
              قائمة المفضلة فارغة حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {favProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "addresses" && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3">
            {customer.addresses.map((addr) => (
              <div
                key={addr.id}
                className="flex items-start justify-between rounded-2xl border border-border bg-surface p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-ink">{addr.label}</span>
                    {addr.isDefault && (
                      <span className="rounded-full bg-gold-light px-2 py-0.5 text-[10px] font-bold text-plum">
                        افتراضي
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {addr.governorate} — {addr.line}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteAddress(addr.id)}
                  className="text-muted hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="space-y-3 rounded-2xl border border-border bg-surface p-5"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
              <Plus className="h-4 w-4 text-purple" />
              إضافة عنوان جديد
            </h3>
            <input
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="اسم العنوان (مثال: المنزل، العمل)"
              className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm outline-none focus:border-purple"
            />
            <select
              value={newGov}
              onChange={(e) => setNewGov(e.target.value)}
              className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm outline-none focus:border-purple"
            >
              {shippingZones.map((z) => (
                <option key={z.id} value={z.governorate}>
                  {z.governorate}
                </option>
              ))}
            </select>
            <input
              required
              value={newLine}
              onChange={(e) => setNewLine(e.target.value)}
              placeholder="الشارع، رقم المبنى، الدور..."
              className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-sm outline-none focus:border-purple"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-purple py-2.5 text-sm font-bold text-white"
            >
              حفظ العنوان
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center text-sm text-muted">جاري التحميل...</div>
      }
    >
      <AccountContent />
    </Suspense>
  );
}
