import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import { StoreHydrator } from "@/components/providers/StoreHydrator";
import { AnalyticsLoader } from "@/components/providers/AnalyticsLoader";
import { CookieNotice } from "@/components/store/CookieNotice";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://koroshina.me"
  ),
  title: {
    default: "Koroshina by Dina Omar | متجر كروشيه هاندميد",
    template: "%s | Koroshina",
  },
  description:
    "قطع كروشيه يدوية ١٠٠٪ مصنوعة بحب — حقائب، ملابس شتوية، ديكور وهدايا مخصصة بالاسم + كورس Koroshina Classes التفاعلي.",
  openGraph: {
    type: "website",
    locale: "ar_EG",
    siteName: "Koroshina by Dina Omar",
    title: "Koroshina by Dina Omar | متجر كروشيه هاندميد",
    description:
      "قطع كروشيه يدوية ١٠٠٪ مصنوعة بحب — حقائب، ملابس شتوية، ديكور وهدايا مخصصة بالاسم.",
    images: [{ url: "/images/hero/hero-1.jpeg", width: 1200, height: 630 }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={cairo.variable}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-cream text-ink antialiased selection:bg-purple/20 selection:text-plum"
        suppressHydrationWarning
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "Koroshina by Dina Omar",
              url: process.env.NEXT_PUBLIC_SITE_URL || "https://koroshina.me",
              logo: `${(
                process.env.NEXT_PUBLIC_SITE_URL || "https://koroshina.me"
              ).replace(/\/$/, "")}/images/brand/logo.png`,
            }),
          }}
        />
        <StoreHydrator />
        <AnalyticsLoader />
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}
