import "server-only";
import crypto from "crypto";
import { headers } from "next/headers";
import { prisma } from "@/server/db";

export async function getClientIpHash(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for") ?? "127.0.0.1";
  const ip = forwarded.split(",")[0].trim();
  const salt = process.env.AUTH_SECRET ?? "koroshina-salt";
  return crypto
    .createHash("sha256")
    .update(`${ip}:${salt}`)
    .digest("hex")
    .slice(0, 24);
}

/**
 * Atomic Postgres-backed fixed-window rate limiter using INSERT ... ON CONFLICT ... RETURNING.
 */
export async function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number }> {
  const now = new Date();
  const windowThreshold = new Date(now.getTime() - windowMs);

  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    INSERT INTO "RateLimit" ("key", "windowStart", "count")
    VALUES (${bucketKey}, ${now}, 1)
    ON CONFLICT ("key") DO UPDATE
    SET
      "count" = CASE
        WHEN "RateLimit"."windowStart" < ${windowThreshold} THEN 1
        ELSE "RateLimit"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "RateLimit"."windowStart" < ${windowThreshold} THEN ${now}
        ELSE "RateLimit"."windowStart"
      END
    RETURNING "count"
  `;

  const count = Number(rows[0]?.count ?? 1);
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
  };
}
