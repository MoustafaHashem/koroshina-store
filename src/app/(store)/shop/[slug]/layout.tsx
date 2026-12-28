import type { Metadata } from "next";
import { prisma } from "@/server/db";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product
    .findUnique({
      where: { slug },
      include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    })
    .catch(() => null);

  if (!product) {
    return { title: "المنتج غير موجود" };
  }

  const priceEgp = Math.round(product.price / 100);
  const title = product.seoTitle || product.name;
  const description =
    product.seoDescription ||
    `${product.shortDescription} — السعر ${priceEgp} ج.م | Koroshina by Dina Omar`;
  const imageUrl = product.images[0]?.url || "/images/hero/hero-1.jpeg";

  return {
    title,
    description,
    openGraph: {
      type: "website",
      title,
      description,
      images: [{ url: imageUrl, alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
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
  const product = await prisma.product
    .findUnique({
      where: { slug },
      include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
    })
    .catch(() => null);

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://koroshina.me"
  ).replace(/\/$/, "");

  const jsonLd = product
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        sku: product.code,
        description: product.shortDescription,
        image: product.images[0]?.url?.startsWith("http")
          ? product.images[0].url
          : `${siteUrl}${product.images[0]?.url || "/images/hero/hero-1.jpeg"}`,
        brand: {
          "@type": "Brand",
          name: "Koroshina by Dina Omar",
        },
        offers: {
          "@type": "Offer",
          priceCurrency: "EGP",
          price: (product.price / 100).toFixed(2),
          availability:
            product.fulfillment === "MADE_TO_ORDER"
              ? "https://schema.org/PreOrder"
              : "https://schema.org/InStock",
          url: `${siteUrl}/shop/${product.slug}`,
        },
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  );
}
