import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/server/db";

function toCloudinaryOgUrl(url: string, siteUrl: string): string {
  if (!url) return `${siteUrl}/images/hero/hero-1.jpeg`;
  if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
    return url.replace(
      "/upload/",
      "/upload/c_pad,w_1200,h_630,b_rgb:FAF7F2,f_auto,q_auto/"
    );
  }
  return url.startsWith("http") ? url : `${siteUrl}${url}`;
}

async function getVisibleProduct(slug: string) {
  const product = await prisma.product
    .findUnique({
      where: { slug },
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: { select: { stock: true } },
        reviews: { where: { status: "APPROVED" }, select: { rating: true } },
      },
    })
    .catch(() => null);

  if (!product || product.status !== "ACTIVE") return null;

  const totalStock = product.variants.reduce((acc, v) => acc + v.stock, 0);
  if (
    product.fulfillment === "READY_TO_SHIP" &&
    product.outOfStockBehavior === "HIDE" &&
    totalStock <= 0
  ) {
    return null;
  }

  return { product, totalStock };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getVisibleProduct(slug);

  if (!result) {
    return { title: "المنتج غير موجود", robots: { index: false } };
  }

  const { product } = result;
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://koroshina.me"
  ).replace(/\/$/, "");
  const priceEgp = Math.round(product.price / 100);
  const title = product.seoTitle || product.name;
  const description =
    product.seoDescription ||
    `${product.shortDescription} — السعر ${priceEgp} ج.م | Koroshina by Dina Omar`;
  const ogImage = toCloudinaryOgUrl(product.images[0]?.url || "", siteUrl);

  return {
    title,
    description,
    alternates: { canonical: `${siteUrl}/shop/${product.slug}` },
    openGraph: {
      type: "website",
      title,
      description,
      url: `${siteUrl}/shop/${product.slug}`,
      images: [{ url: ogImage, width: 1200, height: 630, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ProductSeoLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getVisibleProduct(slug);

  if (!result) {
    notFound();
  }

  const { product, totalStock } = result;
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://koroshina.me"
  ).replace(/\/$/, "");

  const availability =
    product.fulfillment === "MADE_TO_ORDER" ||
    (totalStock <= 0 && product.outOfStockBehavior === "CONVERT_TO_MTO")
      ? "https://schema.org/MadeToOrder"
      : totalStock > 0
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";

  const reviewCount = product.reviews.length;
  const avgRating =
    reviewCount > 0
      ? Number(
          (
            product.reviews.reduce((a, r) => a + r.rating, 0) / reviewCount
          ).toFixed(1)
        )
      : null;

  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.code,
    description: product.shortDescription,
    image: toCloudinaryOgUrl(product.images[0]?.url || "", siteUrl),
    brand: {
      "@type": "Brand",
      name: "Koroshina by Dina Omar",
    },
    offers: {
      "@type": "Offer",
      priceCurrency: "EGP",
      price: (product.price / 100).toFixed(2),
      availability,
      url: `${siteUrl}/shop/${product.slug}`,
    },
  };

  if (avgRating && reviewCount > 0) {
    productJsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: avgRating,
      reviewCount,
    };
  }

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "الرئيسية", item: `${siteUrl}/` },
      { "@type": "ListItem", position: 2, name: "المتجر", item: `${siteUrl}/shop` },
      {
        "@type": "ListItem",
        position: 3,
        name: product.category.name,
        item: `${siteUrl}/shop?category=${product.category.slug}`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: product.name,
        item: `${siteUrl}/shop/${product.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {children}
    </>
  );
}
