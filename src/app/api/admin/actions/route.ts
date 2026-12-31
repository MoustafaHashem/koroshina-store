import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { getCurrentAdmin } from "@/server/auth/admin";
import { OrderError, placeOrderCore } from "@/server/orders/place-order";
import { transitionOrderStatus } from "@/server/orders/transition-order";
import {
  deleteCloudinaryAsset,
  promoteReviewImageToPublic,
} from "@/server/media/cloudinary";
import type { OrderStatus } from "@/types/domain";

const transitionSchema = z.object({
  orderId: z.string().min(1),
  toStatus: z.enum([
    "PENDING_DEPOSIT_REVIEW",
    "DEPOSIT_REJECTED",
    "CONFIRMED",
    "IN_PRODUCTION",
    "READY_TO_SHIP",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "REFUSED_DELIVERY",
    "RETURNED",
  ]),
  note: z.string().max(500).optional(),
  trackingNumber: z.string().max(120).optional(),
  depositForfeited: z.boolean().optional(),
  restockOnReturn: z.boolean().optional(),
});

const manualOrderSchema = z.object({
  source: z
    .enum(["WEBSITE", "WHATSAPP", "INSTAGRAM", "FACEBOOK", "PHONE", "OTHER"])
    .default("WHATSAPP"),
  customerName: z.string().min(2).max(100),
  phone: z.string().min(10).max(20),
  governorate: z.string().min(2).max(60),
  area: z.string().max(80).optional(),
  addressLine: z.string().max(300).default("طلب يدوي عبر المحادثة"),
  customerNotes: z.string().max(300).optional(),
  paymentChannel: z.enum(["INSTAPAY", "WALLET"]).default("INSTAPAY"),
  paymentPlan: z.enum(["DEPOSIT_COD", "FULL"]).default("DEPOSIT_COD"),
  couponCode: z.string().max(40).optional(),
  initialStatus: z
    .enum(["PENDING_DEPOSIT_REVIEW", "CONFIRMED"])
    .default("CONFIRMED"),
  items: z
    .array(
      z.object({
        key: z.string().optional(),
        productId: z.string().min(1),
        colorOptionId: z.string().optional(),
        sizeOptionId: z.string().optional(),
        quantity: z.number().int().min(1).max(20),
        customName: z.string().max(40).optional(),
        notes: z.string().max(300).optional(),
      })
    )
    .min(1),
});

const productSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(1).max(40),
  name: z.string().min(2).max(160),
  slug: z.string().min(2).max(180),
  shortDescription: z.string().max(500).default(""),
  details: z.string().max(5000).default(""),
  categoryId: z.string().min(1),
  subSectionId: z.string().nullable().optional(),
  price: z.number().int().min(0),
  compareAtPrice: z.number().int().min(0).nullable().optional(),
  fulfillment: z.enum(["MADE_TO_ORDER", "READY_TO_SHIP"]),
  outOfStockBehavior: z.enum(["CONVERT_TO_MTO", "SHOW_SOLD_OUT", "HIDE"]),
  leadTimeMinDays: z.number().int().min(0).max(90).nullable().optional(),
  leadTimeMaxDays: z.number().int().min(0).max(90).nullable().optional(),
  materialsCostType: z.enum(["FIXED", "PERCENT"]).nullable().optional(),
  materialsCostValue: z.number().int().min(0).nullable().optional(),
  allowCustomName: z.boolean().default(false),
  customNameMaxLen: z.number().int().min(1).max(60).default(20),
  allowNotes: z.boolean().default(true),
  isBestSeller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("ACTIVE"),
  images: z.array(z.string().min(1)).default([]),
  options: z
    .array(
      z.object({
        id: z.string().optional(),
        type: z.enum(["COLOR", "SIZE"]),
        label: z.string().min(1).max(60),
        hexColor: z.string().max(20).optional(),
        priceDelta: z.number().int().default(0),
        isAvailable: z.boolean().default(true),
      })
    )
    .default([]),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        colorOptionId: z.string().nullable().optional(),
        sizeOptionId: z.string().nullable().optional(),
        colorLabel: z.string().optional(),
        sizeLabel: z.string().optional(),
        stock: z.number().int().min(0),
        sku: z.string().max(60).nullable().optional(),
      })
    )
    .optional(),
});

const settingsPatchSchema = z
  .object({
    instapayHandle: z.string().max(120).optional(),
    instapayAccountName: z.string().max(120).optional(),
    walletNumber: z.string().max(40).optional(),
    walletType: z.string().max(60).optional(),
    walletAccountName: z.string().max(120).optional(),
    whatsappNumber: z.string().max(40).optional(),
    phone: z.string().max(40).optional(),
    email: z.string().max(120).optional(),
    facebookUrl: z.string().max(250).optional(),
    instagramUrl: z.string().max(250).optional(),
    tiktokUrl: z.string().max(250).optional(),
    workshopAddress: z.string().max(300).optional(),
    responseHours: z.string().max(150).optional(),
    courierName: z.string().max(100).optional(),
    freeShippingThreshold: z.number().int().min(0).nullable().optional(),
    defaultMaterialsCostType: z.enum(["FIXED", "PERCENT"]).optional(),
    defaultMaterialsCostValue: z.number().int().min(0).optional(),
    loyaltyEarnPercent: z.number().int().min(0).max(100).optional(),
    pointValuePiasters: z.number().int().min(1).max(10000).optional(),
    maxRedeemPercent: z.number().int().min(0).max(100).optional(),
    classesPageVisible: z.boolean().optional(),
    classesBannerVisible: z.boolean().optional(),
    storePaused: z.boolean().optional(),
    pauseMessage: z.string().max(400).optional(),
    pendingOrderAutoCancelHours: z.number().int().min(1).max(720).nullable().optional(),
    receiptMaxMB: z.number().int().min(1).max(20).optional(),
    ga4Id: z.string().max(40).optional(),
    metaPixelId: z.string().max(40).optional(),
  })
  .strict();

const shippingPatchSchema = z
  .object({
    fee: z.number().int().min(0).optional(),
    etaMinDays: z.number().int().min(0).max(60).optional(),
    etaMaxDays: z.number().int().min(0).max(60).optional(),
    isCovered: z.boolean().optional(),
    codAvailable: z.boolean().optional(),
  })
  .strict();

const heroPatchSchema = z
  .object({
    imagePath: z.string().min(1).max(500).optional(),
    title: z.string().max(200).optional(),
    subtitle: z.string().max(400).optional(),
    ctaLabel: z.string().max(80).optional(),
    ctaHref: z.string().max(200).optional(),
    sortOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const reviewPatchSchema = z
  .object({
    status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
    isVerifiedBuyer: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  })
  .strict();

const coursePatchSchema = z
  .object({
    title: z.string().min(2).max(200).optional(),
    subtitle: z.string().max(300).optional(),
    badge: z.string().max(100).optional(),
    shortDescription: z.string().max(2000).optional(),
    learnPoints: z.array(z.string().max(300)).optional(),
    featureChips: z.array(z.string().max(100)).optional(),
    audience: z.string().max(300).optional(),
    mode: z.string().max(100).optional(),
    location: z.string().max(300).optional(),
    sessionsInfo: z.string().max(200).optional(),
    startDates: z.array(z.string().max(100)).optional(),
    seatsTotal: z.number().int().min(1).max(500).optional(),
    price: z.number().int().min(0).optional(),
    depositAmount: z.number().int().min(0).optional(),
    bookDetails: z.string().max(2000).optional(),
    isOpen: z.boolean().optional(),
  })
  .strict();

export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { action, payload } = body as { action: string; payload: unknown };

    switch (action) {
      case "transitionOrderStatus": {
        const parsed = transitionSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "بيانات تحديث الحالة غير صالحة." },
            { status: 400 }
          );
        }
        const result = await transitionOrderStatus({
          orderId: parsed.data.orderId,
          toStatus: parsed.data.toStatus as OrderStatus,
          admin: { id: admin.id, name: admin.name },
          note: parsed.data.note,
          trackingNumber: parsed.data.trackingNumber,
          depositForfeited: parsed.data.depositForfeited,
          restockOnReturn: parsed.data.restockOnReturn,
        });
        return NextResponse.json(result);
      }

      case "createManualOrder": {
        const parsed = manualOrderSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "بيانات الأوردر اليدوي غير مكتملة أو غير صالحة." },
            { status: 400 }
          );
        }
        const d = parsed.data;
        const { order } = await placeOrderCore({
          items: d.items.map((it, idx) => ({
            key: it.key || `manual-${idx}`,
            productId: it.productId,
            colorOptionId: it.colorOptionId,
            sizeOptionId: it.sizeOptionId,
            quantity: it.quantity,
            customName: it.customName,
            notes: it.notes,
          })),
          customerName: d.customerName,
          phone: d.phone,
          governorate: d.governorate,
          area: d.area,
          addressLine: d.addressLine || "طلب يدوي عبر المحادثة",
          customerNotes: d.customerNotes,
          couponCode: d.couponCode,
          paymentChannel: d.paymentChannel,
          paymentPlan: d.paymentPlan,
          source: d.source,
          initialStatus: d.initialStatus,
          createdByAdmin: { id: admin.id, name: admin.name },
          skipPauseCheck: true,
          sendTelegram: false,
        });
        return NextResponse.json({
          ok: true,
          id: order.id,
          orderNumber: order.orderNumber,
        });
      }

      case "upsertProduct": {
        const parsed = productSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "بيانات المنتج غير صالحة." },
            { status: 400 }
          );
        }
        const p = parsed.data;

        await prisma.$transaction(async (tx) => {
          const existing = p.id
            ? await tx.product.findUnique({
                where: { id: p.id },
                include: { options: true },
              })
            : null;

          let productId: string;
          if (existing) {
            productId = existing.id;
            await tx.product.update({
              where: { id: productId },
              data: {
                code: p.code,
                name: p.name,
                shortDescription: p.shortDescription,
                details: p.details,
                categoryId: p.categoryId,
                subSectionId: p.subSectionId || null,
                price: p.price,
                compareAtPrice: p.compareAtPrice ?? null,
                fulfillment: p.fulfillment,
                outOfStockBehavior: p.outOfStockBehavior,
                leadTimeMinDays: p.leadTimeMinDays ?? null,
                leadTimeMaxDays: p.leadTimeMaxDays ?? null,
                materialsCostType: p.materialsCostType ?? null,
                materialsCostValue: p.materialsCostValue ?? null,
                allowCustomName: p.allowCustomName,
                customNameMaxLen: p.customNameMaxLen,
                allowNotes: p.allowNotes,
                isBestSeller: p.isBestSeller,
                isNewArrival: p.isNewArrival,
                status: p.status,
              },
            });

            if (p.images.length > 0) {
              await tx.productImage.deleteMany({ where: { productId } });
              await tx.productImage.createMany({
                data: p.images.map((url, idx) => ({
                  productId,
                  url,
                  alt: p.name,
                  sortOrder: idx,
                })),
              });
            }
          } else {
            const created = await tx.product.create({
              data: {
                code: p.code,
                name: p.name,
                slug: p.slug,
                shortDescription: p.shortDescription,
                details: p.details,
                categoryId: p.categoryId,
                subSectionId: p.subSectionId || null,
                price: p.price,
                compareAtPrice: p.compareAtPrice ?? null,
                fulfillment: p.fulfillment,
                outOfStockBehavior: p.outOfStockBehavior,
                leadTimeMinDays: p.leadTimeMinDays ?? null,
                leadTimeMaxDays: p.leadTimeMaxDays ?? null,
                materialsCostType: p.materialsCostType ?? null,
                materialsCostValue: p.materialsCostValue ?? null,
                allowCustomName: p.allowCustomName,
                customNameMaxLen: p.customNameMaxLen,
                allowNotes: p.allowNotes,
                isBestSeller: p.isBestSeller,
                isNewArrival: p.isNewArrival,
                status: p.status,
                images: {
                  create: p.images.map((url, idx) => ({
                    url,
                    alt: p.name,
                    sortOrder: idx,
                  })),
                },
              },
            });
            productId = created.id;
          }

          // Safe option upsert (preserves existing option IDs so ProductVariant FKs are never orphaned!)
          const optionIdMap = new Map<string, string>(); // old/client id OR "TYPE:label" -> real DB id
          const keptOptionIds: string[] = [];

          for (let idx = 0; idx < p.options.length; idx++) {
            const o = p.options[idx];
            const upserted = await tx.productOption.upsert({
              where: {
                productId_type_label: {
                  productId,
                  type: o.type,
                  label: o.label,
                },
              },
              update: {
                hexColor: o.hexColor ?? null,
                priceDelta: o.priceDelta,
                isAvailable: o.isAvailable,
                sortOrder: idx,
              },
              create: {
                productId,
                type: o.type,
                label: o.label,
                hexColor: o.hexColor ?? null,
                priceDelta: o.priceDelta,
                isAvailable: o.isAvailable,
                sortOrder: idx,
              },
            });
            keptOptionIds.push(upserted.id);
            if (o.id) optionIdMap.set(o.id, upserted.id);
            optionIdMap.set(`${o.type}:${o.label}`, upserted.id);
          }

          // Delete only options that were actually removed by admin
          await tx.productOption.deleteMany({
            where: {
              productId,
              id: { notIn: keptOptionIds },
            },
          });

          // Upsert ProductVariant stock rows when provided
          if (Array.isArray(p.variants)) {
            const keptVariantIds: string[] = [];
            for (const v of p.variants) {
              const colorOptionId =
                (v.colorOptionId && optionIdMap.get(v.colorOptionId)) ||
                (v.colorLabel && optionIdMap.get(`COLOR:${v.colorLabel}`)) ||
                null;
              const sizeOptionId =
                (v.sizeOptionId && optionIdMap.get(v.sizeOptionId)) ||
                (v.sizeLabel && optionIdMap.get(`SIZE:${v.sizeLabel}`)) ||
                null;

              const existingVariant = await tx.productVariant.findFirst({
                where: {
                  productId,
                  colorOptionId,
                  sizeOptionId,
                },
              });

              if (existingVariant) {
                const updated = await tx.productVariant.update({
                  where: { id: existingVariant.id },
                  data: {
                    stock: Math.max(0, v.stock),
                    sku: v.sku ?? existingVariant.sku,
                  },
                });
                keptVariantIds.push(updated.id);
              } else {
                const createdV = await tx.productVariant.create({
                  data: {
                    productId,
                    colorOptionId,
                    sizeOptionId,
                    stock: Math.max(0, v.stock),
                    sku: v.sku ?? null,
                  },
                });
                keptVariantIds.push(createdV.id);
              }
            }

            await tx.productVariant.deleteMany({
              where: {
                productId,
                id: { notIn: keptVariantIds },
              },
            });
          }
        });

        return NextResponse.json({ ok: true });
      }

      case "deleteProduct": {
        const id = z.object({ id: z.string().min(1) }).parse(payload).id;
        await prisma.product.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }

      case "addSubSection": {
        const parsed = z
          .object({
            categoryId: z.string().min(1),
            name: z.string().min(1).max(80),
          })
          .parse(payload);
        const count = await prisma.subSection.count({
          where: { categoryId: parsed.categoryId },
        });
        await prisma.subSection.create({
          data: {
            categoryId: parsed.categoryId,
            name: parsed.name.trim(),
            slug: `sub-${Date.now().toString().slice(-6)}`,
            sortOrder: count + 1,
          },
        });
        return NextResponse.json({ ok: true });
      }

      case "deleteSubSection": {
        const id = z.object({ id: z.string().min(1) }).parse(payload).id;
        await prisma.subSection.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }

      case "upsertDiscount": {
        const d = z
          .object({
            id: z.string().optional(),
            name: z.string().min(1).max(120),
            scope: z.enum(["STORE", "CATEGORY", "SUBSECTION", "PRODUCT"]),
            categoryId: z.string().nullable().optional(),
            subSectionId: z.string().nullable().optional(),
            productId: z.string().nullable().optional(),
            type: z.enum(["FIXED", "PERCENT"]),
            value: z.number().int().min(1),
            isActive: z.boolean().default(true),
            startsAt: z.string().nullable().optional(),
            endsAt: z.string().nullable().optional(),
          })
          .parse(payload);

        const data = {
          name: d.name,
          scope: d.scope,
          categoryId: d.scope === "CATEGORY" ? d.categoryId ?? null : null,
          subSectionId: d.scope === "SUBSECTION" ? d.subSectionId ?? null : null,
          productId: d.scope === "PRODUCT" ? d.productId ?? null : null,
          type: d.type,
          value: d.value,
          isActive: d.isActive,
          startsAt: d.startsAt ? new Date(d.startsAt) : null,
          endsAt: d.endsAt ? new Date(d.endsAt) : null,
        };

        const existing = d.id
          ? await prisma.discount.findUnique({ where: { id: d.id } })
          : null;
        if (existing) {
          await prisma.discount.update({ where: { id: existing.id }, data });
        } else {
          await prisma.discount.create({ data });
        }
        return NextResponse.json({ ok: true });
      }

      case "deleteDiscount": {
        const id = z.object({ id: z.string().min(1) }).parse(payload).id;
        await prisma.discount.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }

      case "upsertCoupon": {
        const c = z
          .object({
            code: z.string().min(2).max(40),
            type: z.enum(["FIXED", "PERCENT"]),
            value: z.number().int().min(1),
            maxDiscount: z.number().int().min(1).nullable().optional(),
            minSubtotal: z.number().int().min(0).nullable().optional(),
            scope: z
              .enum(["STORE", "CATEGORY", "SUBSECTION", "PRODUCT"])
              .default("STORE"),
            categoryId: z.string().nullable().optional(),
            usageLimit: z.number().int().min(1).nullable().optional(),
            perCustomerLimit: z.number().int().min(1).nullable().optional(),
            isActive: z.boolean().default(true),
            startsAt: z.string().nullable().optional(),
            endsAt: z.string().nullable().optional(),
          })
          .parse(payload);

        const code = c.code.trim().toUpperCase();
        await prisma.coupon.upsert({
          where: { code },
          update: {
            type: c.type,
            value: c.value,
            maxDiscount: c.maxDiscount ?? null,
            minSubtotal: c.minSubtotal ?? null,
            scope: c.scope,
            categoryId: c.categoryId ?? null,
            usageLimit: c.usageLimit ?? null,
            perCustomerLimit: c.perCustomerLimit ?? 1,
            isActive: c.isActive,
            startsAt: c.startsAt ? new Date(c.startsAt) : null,
            endsAt: c.endsAt ? new Date(c.endsAt) : null,
          },
          create: {
            code,
            type: c.type,
            value: c.value,
            maxDiscount: c.maxDiscount ?? null,
            minSubtotal: c.minSubtotal ?? null,
            scope: c.scope,
            categoryId: c.categoryId ?? null,
            usageLimit: c.usageLimit ?? null,
            perCustomerLimit: c.perCustomerLimit ?? 1,
            isActive: c.isActive,
            startsAt: c.startsAt ? new Date(c.startsAt) : null,
            endsAt: c.endsAt ? new Date(c.endsAt) : null,
          },
        });
        return NextResponse.json({ ok: true });
      }

      case "deleteCoupon": {
        const id = z.object({ id: z.string().min(1) }).parse(payload).id;
        await prisma.coupon.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }

      case "updateShippingZone": {
        const { id, patch } = z
          .object({ id: z.string().min(1), patch: shippingPatchSchema })
          .parse(payload);
        await prisma.shippingZone.update({ where: { id }, data: patch });
        return NextResponse.json({ ok: true });
      }

      case "updateSettings": {
        const patch = settingsPatchSchema.parse(payload);
        await prisma.storeSetting.update({ where: { id: 1 }, data: patch });
        return NextResponse.json({ ok: true });
      }

      case "updatePage": {
        const { slug, patch } = z
          .object({
            slug: z.string().min(1).max(120),
            patch: z.object({
              title: z.string().min(1).max(200).optional(),
              content: z.string().max(50000).optional(),
              isPublished: z.boolean().optional(),
            }),
          })
          .parse(payload);

        const existing = await prisma.page.findUnique({ where: { slug } });
        if (existing) {
          await prisma.page.update({
            where: { slug: existing.slug },
            data: {
              title: patch.title ?? existing.title,
              content: patch.content ?? existing.content,
              isPublished: patch.isPublished ?? existing.isPublished,
              version:
                existing.kind === "POLICY"
                  ? existing.version + 1
                  : existing.version,
            },
          });
        }
        return NextResponse.json({ ok: true });
      }

      case "updateHeroSlide": {
        const { id, patch } = z
          .object({ id: z.string().min(1), patch: heroPatchSchema })
          .parse(payload);
        await prisma.heroSlide.update({ where: { id }, data: patch });
        return NextResponse.json({ ok: true });
      }

      case "reorderHeroSlides": {
        const { orderedIds } = z
          .object({ orderedIds: z.array(z.string().min(1)).min(1) })
          .parse(payload);
        await prisma.$transaction(
          orderedIds.map((id, idx) =>
            prisma.heroSlide.update({
              where: { id },
              data: { sortOrder: idx + 1 },
            })
          )
        );
        return NextResponse.json({ ok: true });
      }

      case "upsertFaq": {
        const f = z
          .object({
            id: z.string().optional(),
            question: z.string().min(2).max(300),
            answer: z.string().min(2).max(3000),
            sortOrder: z.number().int().min(0).optional(),
            isActive: z.boolean().optional(),
          })
          .parse(payload);
        if (f.id) {
          await prisma.faqItem.update({
            where: { id: f.id },
            data: {
              question: f.question.trim(),
              answer: f.answer.trim(),
              ...(f.sortOrder !== undefined ? { sortOrder: f.sortOrder } : {}),
              ...(f.isActive !== undefined ? { isActive: f.isActive } : {}),
            },
          });
        } else {
          const count = await prisma.faqItem.count();
          await prisma.faqItem.create({
            data: {
              question: f.question.trim(),
              answer: f.answer.trim(),
              sortOrder: f.sortOrder ?? count + 1,
              isActive: f.isActive ?? true,
            },
          });
        }
        return NextResponse.json({ ok: true });
      }

      case "deleteFaq": {
        const id = z.object({ id: z.string().min(1) }).parse(payload).id;
        await prisma.faqItem.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }

      case "updateReview": {
        const { id, patch } = z
          .object({ id: z.string().min(1), patch: reviewPatchSchema })
          .parse(payload);

        const review = await prisma.review.findUnique({
          where: { id },
          include: { images: true },
        });
        if (!review) {
          return NextResponse.json({ error: "التقييم غير موجود." }, { status: 404 });
        }

        // Promote authenticated review images to public when APPROVED
        if (patch.status === "APPROVED") {
          for (const img of review.images) {
            if (img.deliveryType === "authenticated") {
              try {
                const promoted = await promoteReviewImageToPublic(img.publicId);
                await prisma.reviewImage.update({
                  where: { id: img.id },
                  data: { url: promoted.url, deliveryType: "upload" },
                });
              } catch (e) {
                console.error("Review image promotion failed:", e);
              }
            }
          }
        }

        // Delete authenticated review images from Cloudinary when REJECTED
        if (patch.status === "REJECTED") {
          for (const img of review.images) {
            void deleteCloudinaryAsset(
              img.publicId,
              img.deliveryType === "upload" ? "upload" : "authenticated"
            ).catch(() => {});
          }
          await prisma.reviewImage.deleteMany({ where: { reviewId: id } });
        }

        await prisma.review.update({ where: { id }, data: patch });
        return NextResponse.json({ ok: true });
      }

      case "deleteReview": {
        const id = z.object({ id: z.string().min(1) }).parse(payload).id;
        const review = await prisma.review.findUnique({
          where: { id },
          include: { images: true },
        });
        if (review) {
          for (const img of review.images) {
            void deleteCloudinaryAsset(
              img.publicId,
              img.deliveryType === "upload" ? "upload" : "authenticated"
            ).catch(() => {});
          }
          await prisma.review.delete({ where: { id } });
        }
        return NextResponse.json({ ok: true });
      }

      case "updateCourseInfo": {
        const patch = coursePatchSchema.parse(payload);
        await prisma.course.update({
          where: { id: "koroshina-classes" },
          data: patch,
        });
        return NextResponse.json({ ok: true });
      }

      case "updateCourseRegistrationStatus": {
        const { id, status } = z
          .object({
            id: z.string().min(1),
            status: z.enum([
              "PENDING_DEPOSIT_REVIEW",
              "CONFIRMED",
              "REJECTED",
              "CANCELLED",
              "ATTENDED",
            ]),
          })
          .parse(payload);

        await prisma.$transaction(async (tx) => {
          const reg = await tx.courseRegistration.findUnique({ where: { id } });
          if (!reg) return;
          const wasActive =
            reg.status !== "REJECTED" && reg.status !== "CANCELLED";
          const isNowInactive = status === "REJECTED" || status === "CANCELLED";

          await tx.courseRegistration.update({
            where: { id },
            data: { status },
          });

          if (wasActive && isNowInactive) {
            await tx.$executeRaw`
              UPDATE "Course"
              SET "seatsBooked" = GREATEST(0, "seatsBooked" - 1)
              WHERE "id" = ${reg.courseId}
            `;
          } else if (!wasActive && !isNowInactive) {
            await tx.$executeRaw`
              UPDATE "Course"
              SET "seatsBooked" = "seatsBooked" + 1
              WHERE "id" = ${reg.courseId}
            `;
          }
        });
        return NextResponse.json({ ok: true });
      }

      case "adjustCustomerPoints": {
        const { userId, delta, note } = z
          .object({
            userId: z.string().optional(),
            delta: z.number().int(),
            note: z.string().max(200).optional(),
          })
          .parse(payload);
        if (!delta) return NextResponse.json({ ok: true });
        const targetUser = userId
          ? await prisma.user.findUnique({ where: { id: userId } })
          : await prisma.user.findFirst({ orderBy: { createdAt: "desc" } });
        if (!targetUser) {
          return NextResponse.json(
            { error: "لا يوجد عميل مسجل بعد." },
            { status: 404 }
          );
        }
        const nextBalance = Math.max(0, targetUser.pointsBalance + delta);
        await prisma.$transaction([
          prisma.user.update({
            where: { id: targetUser.id },
            data: { pointsBalance: nextBalance },
          }),
          prisma.loyaltyTransaction.create({
            data: {
              userId: targetUser.id,
              type: "ADJUSTMENT",
              points: delta,
              balanceAfter: nextBalance,
              note: note || "تعديل يدوي من لوحة التحكم",
            },
          }),
        ]);
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode }
      );
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "البيانات المرسلة غير صالحة." },
        { status: 400 }
      );
    }
    console.error("Admin action error:", err);
    return NextResponse.json(
      { error: "تعذر تنفيذ العملية حالياً." },
      { status: 500 }
    );
  }
}
