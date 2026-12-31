"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  FolderPlus,
  GripVertical,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { formatEGP, toArabicDigits } from "@/lib/format";
import type {
  Fulfillment,
  OutOfStockBehavior,
  Product,
  ProductOption,
} from "@/types/domain";

const IMAGE_CHOICES = [
  "/images/hero/hero-1.jpeg",
  "/images/hero/hero-2.jpeg",
  "/images/hero/hero-3.jpeg",
  "/images/hero/hero-4.jpeg",
  "/images/categories/women.jpeg",
  "/images/categories/men.jpeg",
  "/images/categories/kids.jpeg",
  "/images/categories/decor.jpeg",
  "/images/categories/occasions.jpeg",
];

interface DraftColor {
  label: string;
  hexColor: string;
}

interface DraftSize {
  label: string;
  priceDeltaEgp: number;
}

export default function AdminProductsPage() {
  const products = useAppStore((s) => s.products);
  const categories = useAppStore((s) => s.categories);
  const subSections = useAppStore((s) => s.subSections);
  const presets = useAppStore((s) => s.optionPresets);
  const upsertProduct = useAppStore((s) => s.upsertProduct);
  const deleteProduct = useAppStore((s) => s.deleteProduct);
  const addSubSection = useAppStore((s) => s.addSubSection);
  const deleteSubSection = useAppStore((s) => s.deleteSubSection);

  const [editing, setEditing] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Sub-section quick manager state
  const [subCatId, setSubCatId] = useState(categories[0]?.id ?? "cat-women");
  const [newSubName, setNewSubName] = useState("");

  // Basic product fields
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "cat-women");
  const [subSectionId, setSubSectionId] = useState<string>("");
  const [priceEgp, setPriceEgp] = useState("350");
  const [compareEgp, setCompareEgp] = useState("");
  const [fulfillment, setFulfillment] = useState<Fulfillment>("MADE_TO_ORDER");
  const [oosBehavior, setOosBehavior] =
    useState<OutOfStockBehavior>("CONVERT_TO_MTO");
  const [leadMin, setLeadMin] = useState("3");
  const [leadMax, setLeadMax] = useState("5");
  const [materialsEgp, setMaterialsEgp] = useState("80");
  const [shortDesc, setShortDesc] = useState("");
  const [details, setDetails] = useState(
    "خيط عالي الجودة، يُغسل يدوياً بماء بارد ويُجفف مفروداً."
  );

  // Toggles for customer options
  const [enableColors, setEnableColors] = useState(true);
  const [selectedColors, setSelectedColors] = useState<DraftColor[]>([]);
  const [customColorName, setCustomColorName] = useState("");
  const [customColorHex, setCustomColorHex] = useState("#5B2C6F");

  const [enableSizes, setEnableSizes] = useState(true);
  const [selectedSizes, setSelectedSizes] = useState<DraftSize[]>([]);
  const [customSizeName, setCustomSizeName] = useState("");
  const [customSizeDelta, setCustomSizeDelta] = useState("0");

  const [allowCustomName, setAllowCustomName] = useState(true);
  const [allowNotes, setAllowNotes] = useState(true);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [variantStock, setVariantStock] = useState<Record<string, number>>({});

  // Images
  const [productImages, setProductImages] = useState<string[]>([
    IMAGE_CHOICES[0],
  ]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const reorderImages = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return;
    setProductImages((prev) => {
      if (from >= prev.length || to >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const colorPresets = presets.filter((p) => p.type === "COLOR");
  const sizePresets = presets.filter((p) => p.type === "SIZE");

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploadError(null);
    setUploadingImg(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", "products");
        const res = await fetch("/api/admin/uploads", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok || !data.url) {
          throw new Error(data.error ?? "تعذر رفع الصورة.");
        }
        uploadedUrls.push(data.url);
      }
      setProductImages((prev) => {
        const cleaned =
          prev.length === 1 && IMAGE_CHOICES.includes(prev[0]) && !editing
            ? []
            : prev;
        return [...uploadedUrls, ...cleaned];
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "تعذر رفع الصورة.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const openNew = () => {
    setEditing(null);
    setName("");
    setCode(`P0${products.length + 1}`);
    setCategoryId(categories[0]?.id ?? "cat-women");
    setSubSectionId("");
    setPriceEgp("350");
    setCompareEgp("");
    setFulfillment("MADE_TO_ORDER");
    setOosBehavior("CONVERT_TO_MTO");
    setLeadMin("3");
    setLeadMax("5");
    setMaterialsEgp("80");
    setShortDesc("");
    setDetails("خيط عالي الجودة، يُغسل يدوياً بماء بارد ويُجفف مفروداً.");

    // Default colors & sizes from presets
    setEnableColors(true);
    setSelectedColors(
      colorPresets.slice(0, 3).map((c) => ({
        label: c.label,
        hexColor: c.hexColor ?? "#5B2C6F",
      }))
    );
    setEnableSizes(true);
    setSelectedSizes(
      sizePresets.slice(0, 3).map((s, idx) => ({
        label: s.label,
        priceDeltaEgp: idx === 2 ? 50 : 0,
      }))
    );

    setAllowCustomName(true);
    setAllowNotes(true);
    setIsBestSeller(false);
    setIsNewArrival(true);
    setProductImages([IMAGE_CHOICES[0]]);
    setUploadError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCode(p.code);
    setCategoryId(p.categoryId);
    setSubSectionId(p.subSectionId ?? "");
    setPriceEgp(String(Math.round(p.price / 100)));
    setCompareEgp(
      p.compareAtPrice ? String(Math.round(p.compareAtPrice / 100)) : ""
    );
    setFulfillment(p.fulfillment);
    setOosBehavior(p.outOfStockBehavior);
    setLeadMin(String(p.leadTimeMinDays ?? 3));
    setLeadMax(String(p.leadTimeMaxDays ?? 5));
    setMaterialsEgp(
      p.materialsCostValue && p.materialsCostType === "FIXED"
        ? String(Math.round(p.materialsCostValue / 100))
        : "80"
    );
    setShortDesc(p.shortDescription);
    setDetails(p.details);

    const existingColors = p.options
      .filter((o) => o.type === "COLOR")
      .map((o) => ({ label: o.label, hexColor: o.hexColor ?? "#5B2C6F" }));
    const existingSizes = p.options
      .filter((o) => o.type === "SIZE")
      .map((o) => ({
        label: o.label,
        priceDeltaEgp: Math.round(o.priceDelta / 100),
      }));

    setEnableColors(existingColors.length > 0);
    setSelectedColors(existingColors);
    setEnableSizes(existingSizes.length > 0);
    setSelectedSizes(existingSizes);

    const stockMap: Record<string, number> = {};
    for (const v of p.variants) {
      const cLabel =
        p.options.find((o) => o.id === v.colorOptionId)?.label ?? "";
      const sLabel =
        p.options.find((o) => o.id === v.sizeOptionId)?.label ?? "";
      stockMap[`${cLabel}::${sLabel}`] = v.stock;
    }
    setVariantStock(stockMap);

    setAllowCustomName(p.allowCustomName);
    setAllowNotes(p.allowNotes);
    setIsBestSeller(p.isBestSeller);
    setIsNewArrival(p.isNewArrival);
    setProductImages(p.images.length > 0 ? p.images : [IMAGE_CHOICES[0]]);
    setUploadError(null);
    setModalOpen(true);
  };

  const togglePresetColor = (label: string, hexColor: string) => {
    setSelectedColors((prev) =>
      prev.some((c) => c.label === label)
        ? prev.filter((c) => c.label !== label)
        : [...prev, { label, hexColor }]
    );
  };

  const addCustomColor = () => {
    const trimmed = customColorName.trim();
    if (!trimmed) return;
    if (!selectedColors.some((c) => c.label === trimmed)) {
      setSelectedColors((prev) => [
        ...prev,
        { label: trimmed, hexColor: customColorHex },
      ]);
    }
    setCustomColorName("");
  };

  const togglePresetSize = (label: string) => {
    setSelectedSizes((prev) =>
      prev.some((s) => s.label === label)
        ? prev.filter((s) => s.label !== label)
        : [...prev, { label, priceDeltaEgp: 0 }]
    );
  };

  const addCustomSize = () => {
    const trimmed = customSizeName.trim();
    if (!trimmed) return;
    if (!selectedSizes.some((s) => s.label === trimmed)) {
      setSelectedSizes((prev) => [
        ...prev,
        { label: trimmed, priceDeltaEgp: Number(customSizeDelta) || 0 },
      ]);
    }
    setCustomSizeName("");
    setCustomSizeDelta("0");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const id = editing?.id ?? `prod-${Date.now()}`;
    const slug =
      editing?.slug ??
      `${code.toLowerCase()}-${Date.now().toString().slice(-4)}`;

    const builtOptions: ProductOption[] = [
      ...(enableColors
        ? selectedColors.map((c, i) => ({
            id: `${id}-c${i}`,
            type: "COLOR" as const,
            label: c.label,
            hexColor: c.hexColor,
            priceDelta: 0,
            isAvailable: true,
          }))
        : []),
      ...(enableSizes
        ? selectedSizes.map((s, i) => ({
            id: `${id}-s${i}`,
            type: "SIZE" as const,
            label: s.label,
            priceDelta: Math.round(s.priceDeltaEgp * 100),
            isAvailable: true,
          }))
        : []),
    ];

    const colorList = enableColors && selectedColors.length > 0 ? selectedColors : [{ label: "", hexColor: "" }];
    const sizeList = enableSizes && selectedSizes.length > 0 ? selectedSizes : [{ label: "", priceDeltaEgp: 0 }];

    const builtVariants =
      fulfillment === "READY_TO_SHIP"
        ? colorList.flatMap((c) =>
            sizeList.map((s) => {
              const key = `${c.label}::${s.label}`;
              const colorOpt = builtOptions.find(
                (o) => o.type === "COLOR" && o.label === c.label
              );
              const sizeOpt = builtOptions.find(
                (o) => o.type === "SIZE" && o.label === s.label
              );
              return {
                id: `${id}-v-${c.label}-${s.label}`,
                colorOptionId: colorOpt?.id,
                sizeOptionId: sizeOpt?.id,
                colorLabel: c.label || undefined,
                sizeLabel: s.label || undefined,
                stock: Math.max(0, Number(variantStock[key] ?? 0)),
              };
            })
          )
        : editing?.variants ?? [];

    const product: Product = {
      id,
      code: code.trim() || "P000",
      name: name.trim(),
      slug,
      shortDescription:
        shortDesc.trim() || "قطعة كروشيه يدوية مصنوعة بحب في مشغل Koroshina.",
      details: details.trim() || "خيط عالي الجودة، يُغسل يدوياً بماء بارد.",
      categoryId,
      subSectionId: subSectionId || undefined,
      price: Math.max(0, Number(priceEgp) || 0) * 100,
      compareAtPrice: compareEgp ? Number(compareEgp) * 100 : undefined,
      fulfillment,
      outOfStockBehavior: oosBehavior,
      leadTimeMinDays: Number(leadMin) || 3,
      leadTimeMaxDays: Number(leadMax) || 5,
      materialsCostType: "FIXED",
      materialsCostValue: (Number(materialsEgp) || 0) * 100,
      allowCustomName,
      customNameMaxLen: 20,
      allowNotes,
      isBestSeller,
      isNewArrival,
      status: "ACTIVE",
      images: productImages.length > 0 ? productImages : [IMAGE_CHOICES[0]],
      options: builtOptions,
      variants: builtVariants,
      ratingAvg: editing?.ratingAvg ?? 5.0,
      ratingCount: editing?.ratingCount ?? 0,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    };

    void upsertProduct(product);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">
            المنتجات والمخزون ({toArabicDigits(products.length)})
          </h1>
          <p className="text-xs text-muted">
            أي منتج تضيفينه هنا يظهر فوراً في المتجر والصفحة الرئيسية
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-purple px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-plum"
        >
          <Plus className="h-4 w-4" />
          إضافة منتج جديد
        </button>
      </div>

      {/* Sub-sections Management Section */}
      <section className="rounded-3xl border border-border bg-surface p-5 shadow-2xs">
        <div className="mb-3 flex items-center gap-2">
          <FolderPlus className="h-5 w-5 text-purple" />
          <h2 className="text-base font-extrabold text-ink">
            إدارة الأقسام الفرعية
          </h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newSubName.trim()) return;
            addSubSection(subCatId, newSubName);
            setNewSubName("");
          }}
          className="flex flex-wrap gap-2"
        >
          <select
            value={subCatId}
            onChange={(e) => setSubCatId(e.target.value)}
            className="rounded-xl border border-border bg-cream px-3 py-2 text-xs font-bold outline-none focus:border-purple"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                القسم الرئيسي: {c.name}
              </option>
            ))}
          </select>
          <input
            required
            value={newSubName}
            onChange={(e) => setNewSubName(e.target.value)}
            placeholder="اسم القسم الفرعي الجديد (مثال: شنط صيفي، شيلان...)"
            className="min-w-52 flex-1 rounded-xl border border-border bg-cream px-3.5 py-2 text-xs outline-none focus:border-purple"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-purple px-4 py-2 text-xs font-extrabold text-white hover:bg-plum"
          >
            <Plus className="h-4 w-4" />
            إضافة قسم فرعي
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {subSections
            .filter((s) => s.categoryId === subCatId)
            .map((sub) => (
              <span
                key={sub.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold-light/60 px-3 py-1 text-xs font-bold text-plum"
              >
                <span>{sub.name}</span>
                <button
                  type="button"
                  onClick={() => deleteSubSection(sub.id)}
                  aria-label={`حذف ${sub.name}`}
                  className="rounded-full p-0.5 text-plum/60 hover:bg-rose-100 hover:text-rose-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          {subSections.filter((s) => s.categoryId === subCatId).length === 0 && (
            <span className="text-xs text-muted">
              لا توجد أقسام فرعية تحت هذا القسم بعد.
            </span>
          )}
        </div>
      </section>

      {/* Products Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => {
          const cat = categories.find((c) => c.id === p.categoryId);
          const sub = subSections.find((s) => s.id === p.subSectionId);
          return (
            <div
              key={p.id}
              className="flex gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-2xs"
            >
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-cream">
                <Image
                  src={p.images[0] ?? "/images/categories/women.jpeg"}
                  alt={p.name}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-muted" dir="ltr">
                      {p.code}
                    </span>
                    <span className="rounded bg-cream-dark px-1.5 py-0.5 text-[10px] font-bold text-plum">
                      {cat?.name}
                      {sub ? ` • ${sub.name}` : ""}
                    </span>
                  </div>
                  <h3 className="line-clamp-1 text-sm font-extrabold text-ink">
                    {p.name}
                  </h3>
                  <div className="text-xs font-bold text-purple">
                    {formatEGP(p.price)} •{" "}
                    <span className="text-muted">
                      {p.fulfillment === "MADE_TO_ORDER"
                        ? "تصنيع بالطلب"
                        : "جاهز للشحن"}
                    </span>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="inline-flex items-center gap-1 rounded-lg bg-cream px-2.5 py-1 text-xs font-bold text-ink hover:text-purple"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProduct(p.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-plum/45 p-3 sm:p-6">
          <div className="my-4 w-full max-w-2xl rounded-3xl bg-surface p-5 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-extrabold text-ink">
                {editing ? "تعديل منتج" : "إضافة منتج جديد"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4 text-sm">
              {/* Name & Code */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-muted">
                    اسم المنتج *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: حقيبة كروشيه موف ملكي"
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    كود المنتج *
                  </label>
                  <input
                    required
                    dir="ltr"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="P010"
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-end"
                  />
                </div>
              </div>

              {/* Category & SubSection */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    القسم الرئيسي
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setSubSectionId("");
                    }}
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    القسم الفرعي (اختياري)
                  </label>
                  <select
                    value={subSectionId}
                    onChange={(e) => setSubSectionId(e.target.value)}
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2"
                  >
                    <option value="">بدون قسم فرعي</option>
                    {subSections
                      .filter((s) => s.categoryId === categoryId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Prices */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    السعر (ج.م) *
                  </label>
                  <input
                    type="number"
                    required
                    value={priceEgp}
                    onChange={(e) => setPriceEgp(e.target.value)}
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    السعر قبل الخصم (اختياري)
                  </label>
                  <input
                    type="number"
                    value={compareEgp}
                    onChange={(e) => setCompareEgp(e.target.value)}
                    placeholder="سيبيه فاضي لو مفيش خصم"
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2"
                  />
                </div>
              </div>

              {/* Fulfillment & Lead time / Materials */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    نوع التوفر
                  </label>
                  <select
                    value={fulfillment}
                    onChange={(e) =>
                      setFulfillment(e.target.value as Fulfillment)
                    }
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2"
                  >
                    <option value="MADE_TO_ORDER">تصنيع بالطلب (افتراضي)</option>
                    <option value="READY_TO_SHIP">جاهز للشحن</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    عند نفاد الكمية الجاهزة
                  </label>
                  <select
                    value={oosBehavior}
                    onChange={(e) =>
                      setOosBehavior(e.target.value as OutOfStockBehavior)
                    }
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2"
                  >
                    <option value="CONVERT_TO_MTO">يتحول للتصنيع بالطلب</option>
                    <option value="SHOW_SOLD_OUT">إظهار &quot;نفدت&quot;</option>
                    <option value="HIDE">إخفاء من المتجر</option>
                  </select>
                </div>
              </div>

              {fulfillment === "READY_TO_SHIP" && (
                <div className="rounded-2xl border border-purple/20 bg-purple/5 p-3.5">
                  <div className="mb-2 text-xs font-extrabold text-plum">
                    مخزون القطع الجاهزة (لكل لون × مقاس)
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(enableColors && selectedColors.length > 0
                      ? selectedColors
                      : [{ label: "", hexColor: "" }]
                    ).flatMap((c) =>
                      (enableSizes && selectedSizes.length > 0
                        ? selectedSizes
                        : [{ label: "", priceDeltaEgp: 0 }]
                      ).map((s) => {
                        const key = `${c.label}::${s.label}`;
                        const label =
                          [c.label, s.label].filter(Boolean).join(" / ") ||
                          "الكمية المتاحة";
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
                          >
                            <span className="font-bold text-ink">{label}</span>
                            <input
                              type="number"
                              min={0}
                              value={variantStock[key] ?? 0}
                              onChange={(e) =>
                                setVariantStock((prev) => ({
                                  ...prev,
                                  [key]: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                              className="w-20 rounded-lg border border-border bg-cream px-2 py-1 text-center font-extrabold"
                            />
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-muted">
                    أقل مدة تنفيذ (أيام)
                  </label>
                  <input
                    type="number"
                    value={leadMin}
                    onChange={(e) => setLeadMin(e.target.value)}
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-muted">
                    أقصى مدة (أيام)
                  </label>
                  <input
                    type="number"
                    value={leadMax}
                    onChange={(e) => setLeadMax(e.target.value)}
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-muted">
                    خامات العربون (ج.م)
                  </label>
                  <input
                    type="number"
                    value={materialsEgp}
                    onChange={(e) => setMaterialsEgp(e.target.value)}
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-xs font-bold"
                  />
                </div>
              </div>

              {/* Colors Section (Toggleable) */}
              <div className="rounded-2xl border border-border bg-cream/50 p-3.5">
                <label className="flex cursor-pointer items-center justify-between text-xs font-extrabold text-ink">
                  <span>إظهار اختيار الألوان للعميلة</span>
                  <input
                    type="checkbox"
                    checked={enableColors}
                    onChange={(e) => setEnableColors(e.target.checked)}
                    className="h-4 w-4 accent-purple"
                  />
                </label>

                {enableColors && (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {colorPresets.map((c) => {
                        const active = selectedColors.some(
                          (sc) => sc.label === c.label
                        );
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              togglePresetColor(
                                c.label,
                                c.hexColor ?? "#5B2C6F"
                              )
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold transition ${
                              active
                                ? "border-purple bg-purple text-white"
                                : "border-border bg-surface text-ink"
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-full border border-white/60"
                              style={{
                                backgroundColor: c.hexColor ?? "#5B2C6F",
                              }}
                            />
                            {c.label}
                          </button>
                        );
                      })}
                      {/* Custom added colors not in presets */}
                      {selectedColors
                        .filter(
                          (sc) => !colorPresets.some((p) => p.label === sc.label)
                        )
                        .map((sc) => (
                          <span
                            key={sc.label}
                            className="inline-flex items-center gap-1 rounded-full bg-purple px-2.5 py-1 text-xs font-bold text-white"
                          >
                            <span
                              className="h-3 w-3 rounded-full border border-white/60"
                              style={{ backgroundColor: sc.hexColor }}
                            />
                            {sc.label}
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedColors((prev) =>
                                  prev.filter((x) => x.label !== sc.label)
                                )
                              }
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={customColorHex}
                        onChange={(e) => setCustomColorHex(e.target.value)}
                        className="h-8 w-10 cursor-pointer rounded-lg border border-border bg-surface"
                      />
                      <input
                        value={customColorName}
                        onChange={(e) => setCustomColorName(e.target.value)}
                        placeholder="إضافة لون جديد (مثال: كشمير)"
                        className="flex-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={addCustomColor}
                        className="rounded-xl bg-plum px-3 py-1.5 text-xs font-bold text-white"
                      >
                        + إضافة
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Sizes Section (Toggleable + Price Delta) */}
              <div className="rounded-2xl border border-border bg-cream/50 p-3.5">
                <label className="flex cursor-pointer items-center justify-between text-xs font-extrabold text-ink">
                  <span>إظهار اختيار المقاسات للعميلة (مع فرق سعر اختياري)</span>
                  <input
                    type="checkbox"
                    checked={enableSizes}
                    onChange={(e) => setEnableSizes(e.target.checked)}
                    className="h-4 w-4 accent-purple"
                  />
                </label>

                {enableSizes && (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {sizePresets.map((s) => {
                        const active = selectedSizes.some(
                          (ss) => ss.label === s.label
                        );
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => togglePresetSize(s.label)}
                            className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                              active
                                ? "border-purple bg-purple text-white"
                                : "border-border bg-surface text-ink"
                            }`}
                          >
                            {s.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Editable price delta for selected sizes */}
                    {selectedSizes.length > 0 && (
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {selectedSizes.map((s) => (
                          <div
                            key={s.label}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs"
                          >
                            <span className="font-bold text-ink">{s.label}</span>
                            <div className="flex items-center gap-1">
                              <span className="text-[11px] text-muted">
                                فرق السعر:
                              </span>
                              <input
                                type="number"
                                value={s.priceDeltaEgp}
                                onChange={(e) =>
                                  setSelectedSizes((prev) =>
                                    prev.map((x) =>
                                      x.label === s.label
                                        ? {
                                            ...x,
                                            priceDeltaEgp:
                                              Number(e.target.value) || 0,
                                          }
                                        : x
                                    )
                                  )
                                }
                                className="w-16 rounded-lg border border-border bg-cream px-1.5 py-0.5 text-center font-bold"
                              />
                              <span className="text-[10px] text-muted">ج.م</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedSizes((prev) =>
                                    prev.filter((x) => x.label !== s.label)
                                  )
                                }
                                className="text-rose-500"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        value={customSizeName}
                        onChange={(e) => setCustomSizeName(e.target.value)}
                        placeholder="مقاس جديد (مثال: XL أو ٣٠ سم)"
                        className="flex-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        value={customSizeDelta}
                        onChange={(e) => setCustomSizeDelta(e.target.value)}
                        placeholder="فرق ج.م"
                        className="w-20 rounded-xl border border-border bg-surface px-2 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={addCustomSize}
                        className="rounded-xl bg-plum px-3 py-1.5 text-xs font-bold text-white"
                      >
                        + إضافة
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Descriptions */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    وصف قصير للمنتج
                  </label>
                  <textarea
                    rows={2}
                    value={shortDesc}
                    onChange={(e) => setShortDesc(e.target.value)}
                    placeholder="وصف مختصر يظهر تحت اسم المنتج..."
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-muted">
                    تفاصيل القطعة والخيط والعناية
                  </label>
                  <textarea
                    rows={2}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    className="w-full rounded-xl border border-border bg-cream px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Images Upload */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-muted">
                    صور المنتج (يمكنك رفع صورة أو أكثر من جهازك)
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-purple px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-plum">
                    {uploadingImg ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>جاري الرفع...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        <span>رفع صورة من الجهاز</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingImg}
                      onChange={handleUploadImages}
                      className="hidden"
                    />
                  </label>
                </div>

                {uploadError && (
                  <div className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700">
                    {uploadError}
                  </div>
                )}

                {productImages.length > 0 && (
                  <div className="space-y-1.5">
                    {productImages.length > 1 && (
                      <p className="text-[11px] font-semibold text-purple">
                        اسحبي الصور لتغيير ترتيبها (أول صورة هي الصورة الرئيسية)
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2.5">
                      {productImages.map((src, idx) => (
                        <div
                          key={`${src}-${idx}`}
                          draggable
                          onDragStart={() => setDragIdx(idx)}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragOverIdx(idx);
                          }}
                          onDragLeave={() => setDragOverIdx(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (dragIdx !== null) reorderImages(dragIdx, idx);
                            setDragIdx(null);
                            setDragOverIdx(null);
                          }}
                          onDragEnd={() => {
                            setDragIdx(null);
                            setDragOverIdx(null);
                          }}
                          className={`group relative flex flex-col items-center rounded-xl border-2 bg-cream p-1 transition select-none cursor-grab active:cursor-grabbing ${
                            dragOverIdx === idx
                              ? "scale-105 border-gold ring-2 ring-gold"
                              : idx === 0
                              ? "border-purple"
                              : "border-border"
                          }`}
                        >
                          <div className="relative h-16 w-16 overflow-hidden rounded-lg">
                            <img
                              src={src}
                              alt={`صورة ${idx + 1}`}
                              draggable={false}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute top-0.5 start-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-white">
                              <GripVertical className="h-3 w-3" />
                            </span>
                            {idx === 0 && (
                              <span className="absolute inset-x-0 bottom-0 bg-purple/90 text-center text-[9px] font-bold text-white">
                                رئيسية
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setProductImages((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              aria-label="حذف الصورة"
                              className="absolute top-0.5 end-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>

                          {/* Touch-friendly reorder arrows for mobile */}
                          {productImages.length > 1 && (
                            <div className="mt-1 flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => reorderImages(idx, idx - 1)}
                                title="تقديم للأمام"
                                className="rounded bg-surface p-0.5 text-ink shadow-2xs hover:text-purple disabled:opacity-30"
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </button>
                              <span className="text-[10px] font-bold text-muted">
                                {toArabicDigits(idx + 1)}
                              </span>
                              <button
                                type="button"
                                disabled={idx === productImages.length - 1}
                                onClick={() => reorderImages(idx, idx + 1)}
                                title="تأخير للخلف"
                                className="rounded bg-surface p-0.5 text-ink shadow-2xs hover:text-purple disabled:opacity-30"
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1 text-[11px] font-semibold text-muted">
                    أو اختاري من الصور الجاهزة:
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {IMAGE_CHOICES.map((src) => {
                      const active = productImages.includes(src);
                      return (
                        <button
                          key={src}
                          type="button"
                          onClick={() =>
                            setProductImages((prev) =>
                              prev.includes(src) ? prev : [src, ...prev]
                            )
                          }
                          className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 ${
                            active ? "border-purple" : "border-border"
                          }`}
                        >
                          <Image
                            src={src}
                            alt=""
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Feature Toggles */}
              <div className="flex flex-wrap gap-4 rounded-2xl border border-border bg-cream/40 p-3 text-xs font-bold">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={allowCustomName}
                    onChange={(e) => setAllowCustomName(e.target.checked)}
                    className="h-4 w-4 accent-purple"
                  />
                  إظهار خانة اسم مخصص
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={allowNotes}
                    onChange={(e) => setAllowNotes(e.target.checked)}
                    className="h-4 w-4 accent-purple"
                  />
                  إظهار خانة ملاحظات إضافية
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={isBestSeller}
                    onChange={(e) => setIsBestSeller(e.target.checked)}
                    className="h-4 w-4 accent-purple"
                  />
                  الأكثر طلباً
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={isNewArrival}
                    onChange={(e) => setIsNewArrival(e.target.checked)}
                    className="h-4 w-4 accent-purple"
                  />
                  وصل حديثاً
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-purple py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-plum"
              >
                حفظ المنتج
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
