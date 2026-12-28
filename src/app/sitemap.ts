import type { MetadataRoute } from "next";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://koroshina.me"
  ).replace(/\/$/, "");

  const [products, categories, pages, settings] = await Promise.all([
    prisma.product.findMany({
      where: { status: "ACTIVE" },
      select: { slug: true, updatedAt: true },
    }),
    prisma.category.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
    }),
    prisma.page.findMany({
      where: { isPublished: true },
      select: { slug: true, updatedAt: true },
    }),
    prisma.storeSetting.findUnique({ where: { id: 1 } }),
  ]).catch(() => [[], [], [], null] as const);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: new Date(), priority: 1 },
    { url: `${baseUrl}/shop`, lastModified: new Date(), priority: 0.9 },
    { url: `${baseUrl}/track-order`, lastModified: new Date(), priority: 0.5 },
  ];

  if (settings?.classesPageVisible) {
    staticRoutes.push({
      url: `${baseUrl}/classes`,
      lastModified: new Date(),
      priority: 0.85,
    });
  }

  return [
    ...staticRoutes,
    ...categories.map((c) => ({
      url: `${baseUrl}/shop?category=${c.slug}`,
      lastModified: c.updatedAt,
      priority: 0.8,
    })),
    ...products.map((p) => ({
      url: `${baseUrl}/shop/${p.slug}`,
      lastModified: p.updatedAt,
      priority: 0.85,
    })),
    ...pages.map((p) => ({
      url: `${baseUrl}/${p.slug}`,
      lastModified: p.updatedAt,
      priority: 0.4,
    })),
  ];
}
