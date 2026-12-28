"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Store, Heart, ShoppingBag, BookOpen } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { useAppStore } from "@/stores/app-store";
import { cn, toArabicDigits } from "@/lib/format";

export function BottomNav() {
  const pathname = usePathname();
  const items = useCartStore((s) => s.items);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const classesVisible = useAppStore((s) => s.settings.classesPageVisible);
  const totalQty = items.reduce((acc, i) => acc + i.quantity, 0);

  // Hide bottom nav on product detail & checkout where sticky CTA bars live
  if (
    pathname.startsWith("/shop/") ||
    pathname.startsWith("/checkout")
  ) {
    return null;
  }

  const navItems = [
    { href: "/", label: "الرئيسية", icon: Home, active: pathname === "/" },
    {
      href: "/shop",
      label: "المتجر",
      icon: Store,
      active: pathname === "/shop",
    },
    {
      href: "/account?tab=wishlist",
      label: "المفضلة",
      icon: Heart,
      active: pathname === "/account",
    },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-2 pb-safe backdrop-blur-md lg:hidden">
      <div className="mx-auto flex h-16 max-w-md items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-bold transition",
                item.active ? "text-purple" : "text-muted"
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5",
                  item.active && "fill-purple/15 text-purple"
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={openDrawer}
          className="relative flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-bold text-muted"
        >
          <div className="relative">
            <ShoppingBag className="h-5 w-5" />
            {totalQty > 0 && (
              <span className="absolute -top-1.5 -end-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-purple px-1 text-[10px] font-bold text-white">
                {toArabicDigits(totalQty)}
              </span>
            )}
          </div>
          <span>السلة</span>
        </button>

        {classesVisible && (
          <Link
            href="/classes"
            className={cn(
              "flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-bold transition",
              pathname === "/classes" ? "text-purple" : "text-muted"
            )}
          >
            <BookOpen className="h-5 w-5" />
            <span>الكورس</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
