"use client";

import Link from "next/link";
import { Instagram, Facebook, MessageCircle } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAppStore } from "@/stores/app-store";
import { buildWhatsAppLink } from "@/lib/whatsapp";

export function StoreFooter() {
  const settings = useAppStore((s) => s.settings);
  const waHref = buildWhatsAppLink(
    settings.whatsappNumber,
    "أهلاً Koroshina 💜 عندي استفسار بخصوص طلب مخصص"
  );

  return (
    <footer className="mt-14 border-t-2 border-gold/50 bg-cream-dark/70 pb-24 pt-10 lg:pb-10">
      <div className="mx-auto max-w-6xl px-5">
        {/* Brand centered */}
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="lg" />
          <p className="mt-3 text-sm font-semibold text-muted">
            قطع كروشيه يدوية ١٠٠٪ مصنوعة بحب
          </p>

          {/* Social icons */}
          <div className="mt-4 flex items-center gap-4 text-purple">
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-xs transition hover:bg-purple hover:text-white"
            >
              <Instagram className="h-5 w-5" />
            </a>
            <a
              href={settings.facebookUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-xs transition hover:bg-purple hover:text-white"
            >
              <Facebook className="h-5 w-5" />
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-xs transition hover:bg-emerald-600 hover:text-white"
            >
              <MessageCircle className="h-5 w-5" />
            </a>
          </div>
        </div>

        {/* Columns */}
        <div className="mt-8 grid grid-cols-2 gap-6 border-t border-border/80 pt-8 text-sm sm:grid-cols-3">
          <div>
            <h4 className="mb-3 font-extrabold text-ink">التصفح</h4>
            <ul className="space-y-2 text-muted">
              <li>
                <Link href="/shop" className="hover:text-purple">
                  • المتجر
                </Link>
              </li>
              {settings.classesPageVisible && (
                <li>
                  <Link href="/classes" className="hover:text-purple">
                    • Koroshina Classes
                  </Link>
                </li>
              )}
              <li>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-purple"
                >
                  • طلب مخصص عبر واتساب
                </a>
              </li>
              <li>
                <Link href="/track-order" className="hover:text-purple">
                  • تتبع طلبك
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-purple">
                  • من نحن
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 font-extrabold text-ink">المساعدة والسياسات</h4>
            <ul className="space-y-2 text-muted">
              <li>
                <Link href="/policies/shipping" className="hover:text-purple">
                  • الشحن والتوصيل
                </Link>
              </li>
              <li>
                <Link href="/policies/returns" className="hover:text-purple">
                  • الاسترجاع والإلغاء
                </Link>
              </li>
              <li>
                <Link href="/size-care-guide" className="hover:text-purple">
                  • دليل المقاسات والعناية
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-purple">
                  • أسئلة شائعة
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-purple">
                  • تواصل معنا
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <h4 className="mb-3 font-extrabold text-ink">السياسات القانونية</h4>
            <ul className="space-y-2 text-muted">
              <li>
                <Link href="/policies/privacy" className="hover:text-purple">
                  • سياسة الخصوصية
                </Link>
              </li>
              <li>
                <Link href="/policies/terms" className="hover:text-purple">
                  • الشروط والأحكام
                </Link>
              </li>
              <li>
                <Link href="/policies/copyright" className="hover:text-purple">
                  • الملكية الفكرية وحقوق النشر
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Payment badges + copyright */}
        <div className="mt-8 flex flex-col items-center gap-3 border-t border-border/80 pt-6">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            <span className="rounded-lg border border-border bg-surface px-3 py-1.5 text-purple">
              InstaPay
            </span>
            <span className="rounded-lg border border-border bg-surface px-3 py-1.5 text-rose-700">
              Vodafone Cash
            </span>
            <span className="rounded-lg border border-border bg-surface px-3 py-1.5 text-ink">
              الدفع عند الاستلام (COD)
            </span>
          </div>
          <p className="text-xs text-muted" dir="ltr">
            © 2026 Koroshina by Dina Omar • Keep It Simple
          </p>
        </div>
      </div>
    </footer>
  );
}
