import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_COURSE,
  INITIAL_DISCOUNTS,
  INITIAL_FAQS,
  INITIAL_HERO_SLIDES,
  INITIAL_OPTION_PRESETS,
  INITIAL_PAGES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SHIPPING_ZONES,
  INITIAL_SUBSECTIONS,
} from "../src/data/mock-data";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding Koroshina Store database...");

  // 1. Store settings singleton
  await prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });

  // 2. Admin account (idempotent: never resets existing password hash)
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@koroshina.me")
    .trim()
    .toLowerCase();
  const initialPass = process.env.ADMIN_INITIAL_PASSWORD || "Koroshina@2027";
  const existingAdmin = await prisma.admin.findUnique({
    where: { email: adminEmail },
  });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(initialPass, 12);
    await prisma.admin.create({
      data: {
        email: adminEmail,
        name: "دينا عمر",
        passwordHash,
        mustChangePassword: false,
      },
    });
    console.log(`✅ Created Admin user: ${adminEmail}`);
  } else {
    console.log(`ℹ️ Admin user already exists: ${adminEmail}`);
  }

  // 3. 5 Main Categories
  for (const cat of INITIAL_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        imagePath: cat.imagePath,
        sortOrder: cat.sortOrder,
      },
      create: {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        imagePath: cat.imagePath,
        sortOrder: cat.sortOrder,
        isActive: cat.isActive,
      },
    });
  }

  // 4. SubSections
  for (const sub of INITIAL_SUBSECTIONS) {
    await prisma.subSection.upsert({
      where: { categoryId_slug: { categoryId: sub.categoryId, slug: sub.slug } },
      update: { name: sub.name, sortOrder: sub.sortOrder },
      create: {
        id: sub.id,
        categoryId: sub.categoryId,
        name: sub.name,
        slug: sub.slug,
        sortOrder: sub.sortOrder,
      },
    });
  }

  // 5. Option Presets
  for (const pre of INITIAL_OPTION_PRESETS) {
    await prisma.optionPreset.upsert({
      where: { type_label: { type: pre.type, label: pre.label } },
      update: { hexColor: pre.hexColor, sortOrder: pre.sortOrder },
      create: {
        id: pre.id,
        type: pre.type,
        label: pre.label,
        hexColor: pre.hexColor,
        sortOrder: pre.sortOrder,
      },
    });
  }

  // 6. Shipping Zones (27 Governorates)
  for (const z of INITIAL_SHIPPING_ZONES) {
    await prisma.shippingZone.upsert({
      where: { governorate: z.governorate },
      update: {},
      create: {
        governorate: z.governorate,
        fee: z.fee,
        etaMinDays: z.etaMinDays,
        etaMaxDays: z.etaMaxDays,
        isCovered: z.isCovered,
        codAvailable: z.codAvailable,
        sortOrder: z.sortOrder,
      },
    });
  }

  // 7. Hero Slides (only if empty)
  const heroCount = await prisma.heroSlide.count();
  if (heroCount === 0) {
    for (const s of INITIAL_HERO_SLIDES) {
      await prisma.heroSlide.create({
        data: {
          imagePath: s.imagePath,
          title: s.title,
          subtitle: s.subtitle,
          ctaLabel: s.ctaLabel,
          ctaHref: s.ctaHref,
          sortOrder: s.sortOrder,
          isActive: s.isActive,
        },
      });
    }
  }

  // 8. Static & Policy Pages
  for (const p of INITIAL_PAGES) {
    await prisma.page.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        kind: p.kind,
        title: p.title,
        content: p.content,
        version: p.version,
      },
    });
  }

  // 9. FAQs (only if empty)
  if ((await prisma.faqItem.count()) === 0) {
    for (const f of INITIAL_FAQS) {
      await prisma.faqItem.create({
        data: {
          question: f.question,
          answer: f.answer,
          sortOrder: f.sortOrder,
          isActive: f.isActive,
        },
      });
    }
  }

  // 10. Koroshina Classes Course
  await prisma.course.upsert({
    where: { id: "koroshina-classes" },
    update: {},
    create: {
      id: "koroshina-classes",
      title: INITIAL_COURSE.title,
      subtitle: INITIAL_COURSE.subtitle,
      badge: INITIAL_COURSE.badge,
      shortDescription: INITIAL_COURSE.shortDescription,
      learnPoints: INITIAL_COURSE.learnPoints,
      featureChips: INITIAL_COURSE.featureChips,
      audience: INITIAL_COURSE.audience,
      mode: INITIAL_COURSE.mode,
      location: INITIAL_COURSE.location,
      sessionsInfo: INITIAL_COURSE.sessionsInfo,
      startDates: INITIAL_COURSE.startDates,
      seatsTotal: INITIAL_COURSE.seatsTotal,
      seatsBooked: INITIAL_COURSE.seatsBooked,
      price: INITIAL_COURSE.price,
      depositAmount: INITIAL_COURSE.depositAmount,
      bookDetails: INITIAL_COURSE.bookDetails,
      coverPath: INITIAL_COURSE.coverPath,
      isOpen: INITIAL_COURSE.isOpen,
    },
  });

  // 11. Sample Products (only if empty so Dina's edits are never overwritten)
  if ((await prisma.product.count()) === 0) {
    for (const p of INITIAL_PRODUCTS) {
      const created = await prisma.product.create({
        data: {
          id: p.id,
          code: p.code,
          name: p.name,
          slug: p.slug,
          shortDescription: p.shortDescription,
          details: p.details,
          categoryId: p.categoryId,
          subSectionId: p.subSectionId,
          price: p.price,
          compareAtPrice: p.compareAtPrice,
          fulfillment: p.fulfillment,
          outOfStockBehavior: p.outOfStockBehavior,
          leadTimeMinDays: p.leadTimeMinDays,
          leadTimeMaxDays: p.leadTimeMaxDays,
          materialsCostType: p.materialsCostType,
          materialsCostValue: p.materialsCostValue,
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
          options: {
            create: p.options.map((o, idx) => ({
              id: o.id,
              type: o.type,
              label: o.label,
              hexColor: o.hexColor,
              priceDelta: o.priceDelta,
              isAvailable: o.isAvailable,
              sortOrder: idx,
            })),
          },
        },
      });

      for (const v of p.variants) {
        await prisma.productVariant.create({
          data: {
            productId: created.id,
            colorOptionId: v.colorOptionId,
            sizeOptionId: v.sizeOptionId,
            stock: v.stock,
            sku: v.sku,
          },
        });
      }
    }
  }

  // 12. Sample Discounts & Coupons
  if ((await prisma.discount.count()) === 0) {
    for (const d of INITIAL_DISCOUNTS) {
      await prisma.discount.create({
        data: {
          name: d.name,
          scope: d.scope,
          categoryId: d.categoryId,
          type: d.type,
          value: d.value,
          isActive: d.isActive,
        },
      });
    }
  }

  for (const c of INITIAL_COUPONS) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: {},
      create: {
        code: c.code,
        type: c.type,
        value: c.value,
        maxDiscount: c.maxDiscount,
        minSubtotal: c.minSubtotal,
        scope: c.scope,
        usageLimit: c.usageLimit,
        usedCount: c.usedCount,
        isActive: c.isActive,
      },
    });
  }

  // 13. Sample Reviews
  if ((await prisma.review.count()) === 0) {
    for (const r of INITIAL_REVIEWS) {
      await prisma.review.create({
        data: {
          productId: r.productId,
          authorName: r.authorName,
          rating: r.rating,
          comment: r.comment,
          status: r.status,
          isVerifiedBuyer: r.isVerifiedBuyer,
          isFeatured: r.isFeatured,
        },
      });
    }
  }

  console.log("✅ Koroshina Store database seeded successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
