import { PrismaClient } from "@prisma/client";

/**
 * Idempotently applies PostgreSQL constraints, partial unique indexes,
 * NULLS NOT DISTINCT unique indexes, and 1001-based sequences that Prisma
 * schema syntax cannot express natively.
 */
export async function applyDatabaseConstraints(prisma: PrismaClient) {
  console.log("🔒 Applying PostgreSQL constraints & sequences...");

  // 1. Ensure Order_seq_seq starts at >= 1001 (KORO-1001)
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE
      max_seq INT;
    BEGIN
      SELECT COALESCE(MAX("seq"), 0) INTO max_seq FROM "Order";
      IF max_seq < 1001 THEN
        PERFORM setval(pg_get_serial_sequence('"Order"', 'seq'), GREATEST(max_seq, 1000), true);
      END IF;
    END $$;
  `);

  // 2. Ensure CourseRegistration_seq_seq starts at >= 1001 (CLS-1001)
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE
      max_seq INT;
    BEGIN
      SELECT COALESCE(MAX("seq"), 0) INTO max_seq FROM "CourseRegistration";
      IF max_seq < 1001 THEN
        PERFORM setval(pg_get_serial_sequence('"CourseRegistration"', 'seq'), GREATEST(max_seq, 1000), true);
      END IF;
    END $$;
  `);

  // 3. CHECK (stock >= 0) on ProductVariant
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      ALTER TABLE "ProductVariant"
        ADD CONSTRAINT "ProductVariant_stock_nonnegative" CHECK ("stock" >= 0);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);

  // 4. UNIQUE NULLS NOT DISTINCT on ProductVariant(productId, colorOptionId, sizeOptionId)
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "ProductVariant_unique_combo"
      ON "ProductVariant" ("productId", "colorOptionId", "sizeOptionId")
      NULLS NOT DISTINCT;
  `);

  // 5. UNIQUE NULLS NOT DISTINCT on ShippingZone(governorate, area)
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "ShippingZone_unique_gov_area"
      ON "ShippingZone" ("governorate", "area")
      NULLS NOT DISTINCT;
  `);

  // 6. CHECK (rating BETWEEN 1 AND 5) on Review
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      ALTER TABLE "Review"
        ADD CONSTRAINT "Review_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);

  // 7. Partial unique index on LoyaltyTransaction(orderId, type) for DB-level idempotency
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "LoyaltyTransaction_order_type_unique"
      ON "LoyaltyTransaction" ("orderId", "type")
      WHERE "orderId" IS NOT NULL;
  `);

  console.log("✅ PostgreSQL constraints & sequences verified.");
}

if (require.main === module) {
  const prisma = new PrismaClient();
  applyDatabaseConstraints(prisma)
    .catch((e) => {
      console.error("❌ Constraint application failed:", e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
