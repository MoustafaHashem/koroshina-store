"use client";

import Script from "next/script";
import { useAppStore } from "@/stores/app-store";

export function AnalyticsLoader() {
  const ga4Id = useAppStore((s) => s.settings.ga4Id);
  const metaPixelId = useAppStore((s) => s.settings.metaPixelId);

  return (
    <>
      {ga4Id && /^G-[A-Z0-9]+$/i.test(ga4Id.trim()) && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id.trim()}`}
            strategy="afterInteractive"
          />
          <Script id="koroshina-ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4Id.trim()}');`}
          </Script>
        </>
      )}

      {metaPixelId && /^\d+$/.test(metaPixelId.trim()) && (
        <Script id="koroshina-meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${metaPixelId.trim()}');fbq('track','PageView');`}
        </Script>
      )}
    </>
  );
}
