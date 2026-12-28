import "server-only";
import crypto from "crypto";
import { headers } from "next/headers";
import { prisma } from "@/server/db";

export async function getClientIpHash(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for") ?? "127.0.0.1";
  const ip = forwarded.split(",")[0].trim();
  const salt = process.env.AUTH_SECRET ?? "koroshina-salt";
  return crypto.createHash("sha256").update(`${ip}:${salt}`).digest("hex").slice(0, 24);
}

/**
 * Postgres-backed fixed-window rate limiter.
 */
export async function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number }> {
  // Relax rate limit locally during development testing (strict in production)
  const effectiveLimit =
    process.env.NODE_ENV === "development" ? Math.max(limit, 50) : limit;
  const now = new Date();
  const existing = await prisma.rateLimit.findUnique({
    where: { key: bucketKey },
  });

  if (!existing || now.getTime() - existing.windowStart.getTime() > windowMs) {
    await prisma.rateLimit.upsert({
      where: { key: bucketKey },
      create: { key: bucketKey, windowStart: now, count: 1 },
      update: { windowStart: now, count: 1 },
    });
    return { allowed: true, remaining: effectiveLimit - 1 };
  }

  if (existing.count >= effectiveLimit) {
    return { allowed: false, remaining: 0 };
  }

  const updated = await prisma.rateLimit.update({
    where: { key: bucketKey },
    data: { count: { increment: 1 } },
  });

  return {
    allowed: updated.count <= effectiveLimit,
    remaining: Math.max(0, effectiveLimit - updated.count),
  };
}
