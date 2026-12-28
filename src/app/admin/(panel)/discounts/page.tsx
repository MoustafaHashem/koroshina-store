"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { formatEGP, toArabicDigits } from "@/lib/format";
import type { AmountType, Discount, DiscountScope } from "@/types/domain";

export default function AdminDiscountsPage() {
  const discounts = useAppStore((s) => s.discounts);
  const coupons = useAppStore((s) => s.coupons);
  const categories = useAppStore((s) => s.categories);
  const subSections = useAppStore((s) => s.subSections);
  const products = useAppStore((s) => s.products);
  const shippingZones = useAppStore((s) => s.shippingZones);
  const settings = useAppStore((s) => s.settings);
  const upsertCoupon = useAppStore((s) => s.upsertCoupon);
  const deleteCoupon = useAppStore((s) => s.deleteCoupon);
  const upsertDiscount = useAppStore((s) => s.upsertDiscount);
  const deleteDiscount = useAppStore((s) => s.deleteDiscount);
  const updateShippingZone = useAppStore((s) => s.updateShippingZone);
  const updateSettings = useAppStore((s) => s.updateSettings);

  // Coupon form state
  const [code, setCode] = useState("");
  const [cType, setCType] = useState<AmountType>("FIXED");
  const [cVal, setCVal] = useState("50");
  const [cLimit, setCLimit] = useState("50");

  // Auto-discount form state
  const [dName, setDName] = useState("");
  const [dScope, setDScope] = useState<DiscountScope>("CATEGORY");
  const [dCategoryId, setDCategoryId] = useState(categories[0]?.id ?? "");
  const [dSubSectionId, setDSubSectionId] = useState(subSections[0]?.id ?? "");
  const [dProductId, setDProductId] = useState(products[0]?.id ?? "");
  const [dType, setDType] = useState<AmountType>("PERCENT");
  const [dVal, setDVal] = useState("10");

  const handleAddDiscount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dName.trim()) return;
    const val = Number(dVal) || 0;
    if (val <= 0) return;

    const next: Discount = {
      id: `disc-${Date.now()}`,
      name: dName.trim(),
      scope: dScope,
      categoryId: dScope === "CATEGORY" ? dCategoryId : undefined,
      subSectionId: dScope === "SUBSECTION" ? dSubSectionId : undefined,
      productId: dScope === "PRODUCT" ? dProductId : undefined,
      type: dType,
      value: dType === "FIXED" ? val * 100 : Math.min(90, val),
      isActive: true,
    };
    upsertDiscount(next);
    setDName("");
  };

  const describeDiscountTarget = (d: Discount): string => {
    if (d.scope === "STORE") return "كل المتجر";
    if (d.scope === "CATEGORY") {
      const cat = categories.find((c) => c.id === d.categoryId);
      return `قسم رئيسي: ${cat?.name ?? "غير محدد"}`;
    }
    if (d.scope === "SUBSECTION") {
      const sub = subSections.find((s) => s.id === d.subSectionId);
      return `قسم فرعي: ${sub?.name ?? "غير محدد"}`;
    }
    const prod = products.find((p) => p.id === d.productId);
    return `منتج: ${prod?.name ?? "غير محدد"}`;
  };

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const val = Number(cVal) || 0;
    const parsedLimit = cLimit.trim() ? Math.max(1, Number(cLimit) || 1) : undefined;
    upsertCoupon({
      id: `coup-${Date.now()}`,
      code: code.trim().toUpperCase(),
      type: cType,
      value: cType === "FIXED" ? val * 100 : val,
      scope: "STORE",
      usageLimit: parsedLimit,
      usedCount: 0,
      isActive: true,
    });
    setCode("");
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-ink">
        الخصومات، الكوبونات والشحن
      </h1>

      {/* Coupons */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs">
        <h2 className="text-base font-extrabold text-ink">أكواد الخصم (Coupons)</h2>
        <p className="mt-0.5 text-xs text-muted">
          يمكن تجميع أكواد الخصم مع الخصومات التلقائية ونقاط الولاء معاً في نفس الطلب.
        </p>

        <form onSubmit={handleAddCoupon} className="mt-4 flex flex-wrap gap-2">
          <input
            required
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="EID20"
            className="w-36 rounded-xl border border-border bg-cream px-3 py-2 text-sm font-bold uppercase"
          />
          <select
            value={cType}
            onChange={(e) => setCType(e.target.value as AmountType)}
            className="rounded-xl border border-border bg-cream px-3 py-2 text-sm"
          >
            <option value="FIXED">مبلغ ثابت (ج.م)</option>
            <option value="PERCENT">نسبة مئوية (٪)</option>
          </select>
          <input
            type="number"
            min={1}
            value={cVal}
            onChange={(e) => setCVal(e.target.value)}
            placeholder="القيمة"
            className="w-24 rounded-xl border border-border bg-cream px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            value={cLimit}
            onChange={(e) => setCLimit(e.target.value)}
            placeholder="حد الاستخدام (مثال: 50)"
            title="الحد الأقصى لعدد مرات استخدام الكود (اتركيه فارغاً لغير محدود)"
            className="w-40 rounded-xl border border-border bg-cream px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-purple px-4 py-2 text-xs font-extrabold text-white"
          >
            <Plus className="h-4 w-4" />
            إضافة كود
          </button>
        </form>

        <div className="mt-4 space-y-2">
          {coupons.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-2xl border border-border bg-cream/60 px-4 py-3 text-sm"
            >
              <div>
                <span className="font-extrabold text-plum" dir="ltr">
                  {c.code}
                </span>
                <span className="ms-2 text-xs text-muted">
                  ({c.type === "PERCENT" ? `${toArabicDigits(c.value)}٪` : formatEGP(c.value)}) •
                  استُخدم {toArabicDigits(c.usedCount)}
                  {c.usageLimit ? ` / ${toArabicDigits(c.usageLimit)}` : ""} مرة • مرة واحدة لكل عميل
                </span>
              </div>
              <button
                type="button"
                onClick={() => deleteCoupon(c.id)}
                className="text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Auto Discounts */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs">
        <h2 className="text-base font-extrabold text-ink">الخصومات التلقائية</h2>
        <p className="mt-0.5 text-xs text-muted">
          يمكنك إنشاء خصم تلقائي على كل المتجر، أو قسم رئيسي، أو قسم فرعي، أو منتج محدد.
        </p>

        <form onSubmit={handleAddDiscount} className="mt-4 space-y-2.5">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              required
              value={dName}
              onChange={(e) => setDName(e.target.value)}
              placeholder="اسم العرض (مثال: خصم الحقائب ١٥٪)"
              className="rounded-xl border border-border bg-cream px-3 py-2 text-sm outline-none focus:border-purple"
            />
            <select
              value={dScope}
              onChange={(e) => setDScope(e.target.value as DiscountScope)}
              className="rounded-xl border border-border bg-cream px-3 py-2 text-sm font-semibold outline-none focus:border-purple"
            >
              <option value="STORE">على كل المتجر</option>
              <option value="CATEGORY">على قسم رئيسي</option>
              <option value="SUBSECTION">على قسم فرعي</option>
              <option value="PRODUCT">على منتج محدد</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            {dScope === "CATEGORY" && (
              <select
                value={dCategoryId}
                onChange={(e) => setDCategoryId(e.target.value)}
                className="min-w-44 flex-1 rounded-xl border border-border bg-cream px-3 py-2 text-sm outline-none focus:border-purple"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {dScope === "SUBSECTION" && (
              <select
                value={dSubSectionId}
                onChange={(e) => setDSubSectionId(e.target.value)}
                className="min-w-44 flex-1 rounded-xl border border-border bg-cream px-3 py-2 text-sm outline-none focus:border-purple"
              >
                {subSections.map((s) => {
                  const parent = categories.find((c) => c.id === s.categoryId);
                  return (
                    <option key={s.id} value={s.id}>
                      {parent ? `${parent.name} — ` : ""}
                      {s.name}
                    </option>
                  );
                })}
              </select>
            )}

            {dScope === "PRODUCT" && (
              <select
                value={dProductId}
                onChange={(e) => setDProductId(e.target.value)}
                className="min-w-44 flex-1 rounded-xl border border-border bg-cream px-3 py-2 text-sm outline-none focus:border-purple"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            )}

            <select
              value={dType}
              onChange={(e) => setDType(e.target.value as AmountType)}
              className="rounded-xl border border-border bg-cream px-3 py-2 text-sm"
            >
              <option value="PERCENT">نسبة مئوية (٪)</option>
              <option value="FIXED">مبلغ ثابت (ج.م)</option>
            </select>

            <input
              type="number"
              min={1}
              required
              value={dVal}
              onChange={(e) => setDVal(e.target.value)}
              className="w-24 rounded-xl border border-border bg-cream px-3 py-2 text-sm font-bold"
            />

            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-purple px-4 py-2 text-xs font-extrabold text-white hover:bg-plum"
            >
              <Plus className="h-4 w-4" />
              إضافة خصم تلقائي
            </button>
          </div>
        </form>

        <div className="mt-4 space-y-2">
          {discounts.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-cream/60 px-4 py-3 text-sm"
            >
              <div>
                <div className="font-bold text-ink">{d.name}</div>
                <div className="text-xs text-muted">
                  {describeDiscountTarget(d)} •{" "}
                  <strong className="text-purple">
                    {d.type === "PERCENT"
                      ? `${toArabicDigits(d.value)}٪`
                      : formatEGP(d.value)}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={d.isActive}
                    onChange={(e) =>
                      upsertDiscount({ ...d, isActive: e.target.checked })
                    }
                    className="accent-purple"
                  />
                  مفعّل
                </label>
                <button
                  type="button"
                  onClick={() => deleteDiscount(d.id)}
                  className="text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Shipping Zones + Free Shipping Threshold */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <h2 className="text-base font-extrabold text-ink">
            مناطق الشحن ({toArabicDigits(shippingZones.length)} محافظة)
          </h2>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span>حد الشحن المجاني (ج.م):</span>
            <input
              type="number"
              value={
                settings.freeShippingThreshold
                  ? Math.round(settings.freeShippingThreshold / 100)
                  : ""
              }
              onChange={(e) =>
                updateSettings({
                  freeShippingThreshold: e.target.value
                    ? Number(e.target.value) * 100
                    : null,
                })
              }
              placeholder="بدون"
              className="w-28 rounded-xl border border-border bg-cream px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="mt-4 max-h-96 space-y-2 overflow-y-auto">
          {shippingZones.map((z) => (
            <div
              key={z.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-cream/40 px-3.5 py-2.5 text-xs"
            >
              <span className="w-28 font-extrabold text-ink">
                {z.governorate}
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={Math.round(z.fee / 100)}
                  onChange={(e) =>
                    updateShippingZone(z.id, {
                      fee: (Number(e.target.value) || 0) * 100,
                    })
                  }
                  className="w-20 rounded-lg border border-border bg-surface px-2 py-1 text-center font-bold"
                />
                <span className="text-muted">ج.م</span>
              </div>
              <label className="flex items-center gap-1 font-bold">
                <input
                  type="checkbox"
                  checked={z.isCovered}
                  onChange={(e) =>
                    updateShippingZone(z.id, { isCovered: e.target.checked })
                  }
                  className="accent-purple"
                />
                نغطيها
              </label>
              <label className="flex items-center gap-1 font-bold">
                <input
                  type="checkbox"
                  checked={z.codAvailable}
                  onChange={(e) =>
                    updateShippingZone(z.id, { codAvailable: e.target.checked })
                  }
                  className="accent-purple"
                />
                COD متاح
              </label>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
