"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  Sparkles,
  PackageSearch,
} from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { useAppStore } from "@/stores/app-store";
import { toArabicDigits } from "@/lib/format";

export function StoreHeader() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const items = useCartStore((s) => s.items);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const settings = useAppStore((s) => s.settings);
  const isCustomerLoggedIn = useAppStore((s) => s.isCustomerLoggedIn);
  const customer = useAppStore((s) => s.customer);
  const logoutCustomer = useAppStore((s) => s.logoutCustomer);

  const totalQty = items.reduce((acc, i) => acc + i.quantity, 0);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    router.push(`/shop${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-cream/95 backdrop-blur-md">
        <div className="mx-auto grid h-18 max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-3 sm:h-20 sm:px-6">
          {/* Start (Right in RTL): Menu button on mobile + Desktop Nav */}
          <div className="flex items-center justify-start gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="القائمة"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-ink transition hover:bg-cream-dark lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav className="hidden items-center gap-5 text-sm font-bold text-ink/85 lg:flex">
              <Link href="/" className="transition hover:text-purple">
                الرئيسية
              </Link>
              <Link href="/shop" className="transition hover:text-purple">
                المتجر
              </Link>
              {settings.classesPageVisible && (
                <Link
                  href="/classes"
                  className="flex items-center gap-1 text-purple transition hover:text-plum"
                >
                  <Sparkles className="h-3.5 w-3.5 text-gold" />
                  Koroshina Classes
                </Link>
              )}
              <Link href="/track-order" className="transition hover:text-purple">
                تتبع طلبك
              </Link>
              <Link href="/about" className="transition hover:text-purple">
                من نحن
              </Link>
            </nav>
          </div>

          {/* Center: Brand Logo (exact geometric center) */}
          <Link href="/" className="flex items-center justify-center">
            <BrandLogo size="md" />
          </Link>

          {/* End (Left in RTL): Search, Bag, Account */}
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="بحث"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-ink transition hover:bg-cream-dark"
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={openDrawer}
              aria-label="السلة"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-ink transition hover:bg-cream-dark"
            >
              <ShoppingBag className="h-5 w-5" />
              {totalQty > 0 && (
                <span className="absolute -top-0.5 -end-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-purple px-1 text-[11px] font-bold text-white shadow-sm">
                  {toArabicDigits(totalQty)}
                </span>
              )}
            </button>

            <Link
              href="/account"
              aria-label="حسابي"
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-ink transition hover:bg-cream-dark"
            >
              <User className="h-5 w-5" />
              {isCustomerLoggedIn && (
                <span className="absolute bottom-2 start-2 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-cream" />
              )}
            </Link>

            {isCustomerLoggedIn && (
              <button
                type="button"
                onClick={logoutCustomer}
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
                className="hidden h-10 w-10 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50 sm:flex"
              >
                <LogOut className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Inline search bar */}
        {searchOpen && (
          <div className="border-t border-border bg-surface px-4 py-3">
            <form
              onSubmit={handleSearch}
              className="mx-auto flex max-w-2xl items-center gap-2"
            >
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحثي عن حقيبة، سكارف، فانوس، أو كود المنتج..."
                autoFocus
                className="flex-1 rounded-xl border border-border bg-cream px-4 py-2.5 text-sm outline-none focus:border-purple"
              />
              <button
                type="submit"
                className="rounded-xl bg-purple px-5 py-2.5 text-sm font-bold text-white transition hover:bg-plum"
              >
                بحث
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Drawer Menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-plum/45 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-cream p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <BrandLogo size="sm" />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg p-1.5 text-muted hover:bg-cream-dark"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-5 flex flex-1 flex-col gap-1.5 text-sm font-bold">
              {[
                { href: "/", label: "الرئيسية" },
                { href: "/shop", label: "المتجر وكل المنتجات" },
                ...(settings.classesPageVisible
                  ? [{ href: "/classes", label: "Koroshina Classes ✨" }]
                  : []),
                { href: "/account", label: "حسابي ونقاط الولاء" },
                { href: "/about", label: "من نحن" },
                { href: "/size-care-guide", label: "دليل المقاسات والعناية" },
                { href: "/faq", label: "أسئلة شائعة" },
                { href: "/contact", label: "تواصل معنا" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-ink transition hover:bg-cream-dark hover:text-purple"
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            <div className="space-y-2 border-t border-border pt-4">
              {isCustomerLoggedIn && (
                <div className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-xs">
                  <span className="truncate font-bold text-ink">
                    {customer.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logoutCustomer();
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 font-extrabold text-rose-700 hover:bg-rose-100"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    تسجيل الخروج
                  </button>
                </div>
              )}
              <Link
                href="/track-order"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-2 rounded-xl bg-surface px-3 py-2.5 text-xs font-bold text-purple transition hover:bg-purple/5"
              >
                <PackageSearch className="h-4 w-4" />
                تتبع حالة الطلب
              </Link>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
