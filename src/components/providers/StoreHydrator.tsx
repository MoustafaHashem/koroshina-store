"use client";

import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";
import { useCartStore } from "@/stores/cart-store";

export function StoreHydrator() {
  const hydrateFromServer = useAppStore((s) => s.hydrateFromServer);
  const hydratedFromServer = useAppStore((s) => s.hydratedFromServer);
  const products = useAppStore((s) => s.products);
  const pruneInvalidItems = useCartStore((s) => s.pruneInvalidItems);

  useEffect(() => {
    void hydrateFromServer();
  }, [hydrateFromServer]);

  useEffect(() => {
    if (!hydratedFromServer) return;
    const activeIds = products
      .filter((p) => p.status === "ACTIVE")
      .map((p) => p.id);
    pruneInvalidItems(activeIds);
  }, [hydratedFromServer, products, pruneInvalidItems]);

  return null;
}
