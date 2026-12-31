import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  INITIAL_CATEGORIES,
  INITIAL_COURSE,
  INITIAL_FAQS,
  INITIAL_HERO_SLIDES,
  INITIAL_OPTION_PRESETS,
  INITIAL_PAGES,
  INITIAL_SHIPPING_ZONES,
} from "../src/data/mock-data";
import { applyDatabaseConstraints } from "./apply-constraints";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding Koroshina Store database (production-safe, no fake catalog data)...");

  // 1. Store settings singleton
  await prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });

  // 2. Admin account (idempotent: never resets existing password hash; requires env vars)
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const initialPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();

  if (!adminEmail) {
    throw new Error("❌ ADMIN_EMAIL is required in .env.local to run db:seed");
  }

  const existingAdmin = await prisma.admin.findUnique({
    where: { email: adminEmail },
  });
  if (!existingAdmin) {
    if (!initialPass || initialPass.length < 10) {
      throw new Error(
        "❌ ADMIN_INITIAL_PASSWORD (min 10 chars) is required in .env.local to create the initial admin."
      );
    }
    const passwordHash = await bcrypt.hash(initialPass, 12);
    await prisma.admin.create({
      data: {
        email: adminEmail,
        name: "دينا عمر",
        passwordHash,
        mustChangePassword: true,
      },
    });
    console.log(`✅ Created Admin user: ${adminEmail} (mustChangePassword=true)`);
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

  // 4. Option Presets (reusable colors & sizes)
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

  // 5. Shipping Zones (27 Governorates)
  for (const z of INITIAL_SHIPPING_ZONES) {
    const existingZone = await prisma.shippingZone.findFirst({
      where: { governorate: z.governorate, area: null },
    });
    if (!existingZone) {
      await prisma.shippingZone.create({
        data: {
          governorate: z.governorate,
          area: null,
          fee: z.fee,
          etaMinDays: z.etaMinDays,
          etaMaxDays: z.etaMaxDays,
          isCovered: z.isCovered,
          codAvailable: z.codAvailable,
          sortOrder: z.sortOrder,
        },
      });
    }
  }

  // 6. Hero Slides (only if empty)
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

  // 7. Static & Policy Pages (stubs)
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

  // 8. FAQs (only if empty)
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

  // 9. Koroshina Classes Course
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
      seatsBooked: 0,
      price: INITIAL_COURSE.price,
      depositAmount: INITIAL_COURSE.depositAmount,
      bookDetails: INITIAL_COURSE.bookDetails,
      coverPath: INITIAL_COURSE.coverPath,
      isOpen: INITIAL_COURSE.isOpen,
    },
  });

  // 10. Apply DB-level constraints & 1001+ sequences
  await applyDatabaseConstraints(prisma);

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
