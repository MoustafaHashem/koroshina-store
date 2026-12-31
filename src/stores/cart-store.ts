"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartItemInput } from "@/types/domain";

interface CartState {
  items: CartItemInput[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: Omit<CartItemInput, "key">) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  pruneInvalidItems: (validProductIds: string[]) => void;
  clearCart: () => void;
}

function makeItemKey(item: Omit<CartItemInput, "key">): string {
  return [
    item.productId,
    item.colorOptionId ?? "",
    item.sizeOptionId ?? "",
    item.customName?.trim() ?? "",
    item.notes?.trim() ?? "",
  ].join("|");
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isDrawerOpen: false,
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      addItem: (item) =>
        set((state) => {
          const key = makeItemKey(item);
          const existing = state.items.find((i) => i.key === key);
          if (existing) {
            return {
              isDrawerOpen: true,
              items: state.items.map((i) =>
                i.key === key
                  ? { ...i, quantity: Math.min(20, i.quantity + item.quantity) }
                  : i
              ),
            };
          }
          return {
            isDrawerOpen: true,
            items: [...state.items, { ...item, key }],
          };
        }),
      updateQuantity: (key, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.key !== key) };
          }
          return {
            items: state.items.map((i) =>
              i.key === key ? { ...i, quantity: Math.min(20, quantity) } : i
            ),
          };
        }),
      removeItem: (key) =>
        set((state) => ({
          items: state.items.filter((i) => i.key !== key),
        })),
      pruneInvalidItems: (validProductIds) =>
        set((state) => {
          const validSet = new Set(validProductIds);
          const next = state.items.filter((i) => validSet.has(i.productId));
          if (next.length === state.items.length) return state;
          return { items: next };
        }),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "koroshina-cart-v1",
      partialize: (state) => ({ items: state.items }),
    }
  )
);
