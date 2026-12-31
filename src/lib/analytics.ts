"use client";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

const firedPurchases = new Set<string>();

export function trackEvent(
  eventName: "view_item" | "add_to_cart" | "begin_checkout" | "purchase",
  params: Record<string, unknown> = {}
) {
  if (typeof window === "undefined") return;

  // Deduplicate purchase events per order number
  if (eventName === "purchase") {
    const txId = String(params.transaction_id ?? "");
    if (txId) {
      if (firedPurchases.has(txId)) return;
      firedPurchases.add(txId);
    }
  }

  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, params);
    }

    if (typeof window.fbq === "function") {
      const fbMap: Record<typeof eventName, string> = {
        view_item: "ViewContent",
        add_to_cart: "AddToCart",
        begin_checkout: "InitiateCheckout",
        purchase: "Purchase",
      };
      window.fbq("track", fbMap[eventName], {
        currency: params.currency ?? "EGP",
        value: params.value,
        content_ids: params.item_id ? [params.item_id] : undefined,
        content_name: params.item_name,
      });
    }
  } catch {
    // Analytics must never break storefront UX
  }
}
