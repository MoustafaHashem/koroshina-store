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
      items: [
        {
          key: "prod-1|o1-c1|o1-s2||",
          productId: "prod-1",
          colorOptionId: "o1-c1",
          sizeOptionId: "o1-s2",
          quantity: 1,
        },
      ],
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
      clearCart: () => set({ items: [] }),
    }),
    {
      name: "koroshina-cart-v1",
      partialize: (state) => ({ items: state.items }),
    }
  )
);
