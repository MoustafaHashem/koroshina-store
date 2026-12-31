"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Percent,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  X,
} from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { cn } from "@/lib/format";

const NAV_LINKS = [
  { href: "/admin", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/admin/orders", label: "الطلبات والأوردر اليدوي", icon: ShoppingBag },
  { href: "/admin/products", label: "المنتجات والمخزون", icon: Package },
  { href: "/admin/discounts", label: "الخصومات والشحن", icon: Percent },
  { href: "/admin/loyalty", label: "نقاط الولاء", icon: Sparkles },
  { href: "/admin/content", label: "المحتوى والسياسات", icon: FileText },
  { href: "/admin/reviews", label: "التقييمات والكورس", icon: Star },
  { href: "/admin/settings", label: "إعدادات المتجر", icon: Settings },
  { href: "/admin/account", label: "الأمان وكلمة المرور", icon: KeyRound },
];

export function AdminShell({
  adminName,
  mustChangePassword,
  children,
}: {
  adminName: string;
  adminEmail: string;
  mustChangePassword: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const logoutAdmin = useAppStore((s) => s.logoutAdmin);
  const [open, setOpen] = useState(false);

  // Enforce mandatory password change on first login
  useEffect(() => {
    if (mustChangePassword && pathname !== "/admin/account") {
      router.replace("/admin/account");
    }
  }, [mustChangePassword, pathname, router]);

  return (
    <div className="flex min-h-screen bg-cream">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-e border-border bg-surface p-4 lg:flex">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <BrandLogo size="sm" />
          <span className="rounded-md bg-purple/10 px-2 py-0.5 text-[10px] font-extrabold text-purple">
            Admin
          </span>
        </div>

        <nav className="mt-4 flex-1 space-y-1">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-bold transition",
                  active
                    ? "bg-purple text-white shadow-xs"
                    : "text-ink/80 hover:bg-cream hover:text-purple"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-border pt-4">
          <p className="px-2 text-xs font-bold text-muted">{adminName}</p>
          <Link
            href="/"
            className="flex items-center justify-center gap-2 rounded-xl border border-border py-2 text-xs font-bold text-ink hover:border-purple"
          >
            <Store className="h-4 w-4 text-purple" />
            فتح المتجر
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logoutAdmin();
              router.push("/admin/login");
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-50 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="h-4 w-4" />
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-lg p-1.5 text-ink"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-extrabold text-plum">
            لوحة تحكم Koroshina
          </span>
          <Link
            href="/"
            className="rounded-lg bg-cream px-2.5 py-1 text-xs font-bold text-purple"
          >
            المتجر
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          {mustChangePassword && pathname !== "/admin/account" ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center text-sm font-bold text-amber-900">
              جاري التحويل لتغيير كلمة المرور الافتراضية...
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-plum/45"
            onClick={() => setOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-surface p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="font-extrabold text-plum">Koroshina Admin</span>
              <button type="button" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1">
              {NAV_LINKS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-bold",
                      active
                        ? "bg-purple text-white"
                        : "text-ink/85 hover:bg-cream"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={async () => {
                await logoutAdmin();
                router.push("/admin/login");
              }}
              className="flex items-center justify-center gap-2 rounded-xl bg-rose-50 py-2.5 text-xs font-bold text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              تسجيل الخروج
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
