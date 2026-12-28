"use client";

import { useEffect } from "react";
import { useAppStore } from "@/stores/app-store";

export function StoreHydrator() {
  const hydrateFromServer = useAppStore((s) => s.hydrateFromServer);

  useEffect(() => {
    void hydrateFromServer();
  }, [hydrateFromServer]);

  return null;
}
