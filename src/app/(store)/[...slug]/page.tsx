"use client";

import { use, useState } from "react";
import Link from "next/link";
import { ChevronDown, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { cn, formatArabicDate } from "@/lib/format";

export default function CmsDynamicPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = use(params);
  const fullSlug = slug.join("/");
  const pages = useAppStore((s) => s.pages);
  const faqs = useAppStore((s) => s.faqs).filter((f) => f.isActive);
  const settings = useAppStore((s) => s.settings);

  const [openFaq, setOpenFaq] = useState<string | null>(faqs[0]?.id ?? null);

  const page = pages.find((p) => p.slug === fullSlug);

  if (!page) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-ink">الصفحة غير موجودة</h1>
        <Link
          href="/"
          className="mt-5 inline-block rounded-xl bg-purple px-6 py-2.5 text-sm font-bold text-white"
        >
          العودة للرئيسية
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-2xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
            {page.title}
          </h1>
          <span className="text-xs font-semibold text-muted">
            آخر تحديث: {formatArabicDate(page.updatedAt)}
          </span>
        </div>

        <div className="mt-5 whitespace-pre-line text-sm leading-loose text-ink/90 sm:text-base">
          {page.content}
        </div>

        {/* Contact extras */}
        {fullSlug === "contact" && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <a
              href={buildWhatsAppLink(
                settings.whatsappNumber,
                "أهلاً Koroshina 💜 عندي استفسار"
              )}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-900"
            >
              <MessageCircle className="h-5 w-5 text-emerald-600" />
              <div>
                <div>واتساب</div>
                <div className="text-xs" dir="ltr">
                  {settings.whatsappNumber}
                </div>
              </div>
            </a>
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-cream p-4 text-sm font-bold text-ink">
              <Phone className="h-5 w-5 text-purple" />
              <div>
                <div>المكالمات</div>
                <div className="text-xs text-muted" dir="ltr">
                  {settings.phone}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-cream p-4 text-sm font-bold text-ink">
              <Mail className="h-5 w-5 text-purple" />
              <div>
                <div>البريد الإلكتروني</div>
                <div className="text-xs text-muted" dir="ltr">
                  {settings.email}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-cream p-4 text-sm font-bold text-ink">
              <MapPin className="h-5 w-5 text-purple" />
              <div>
                <div>المشغل ومواعيد الرد</div>
                <div className="text-xs text-muted">{settings.responseHours}</div>
              </div>
            </div>
          </div>
        )}

        {/* FAQ Accordion */}
        {fullSlug === "faq" && (
          <div className="mt-6 space-y-2.5">
            {faqs.map((faq) => {
              const open = openFaq === faq.id;
              return (
                <div
                  key={faq.id}
                  className="rounded-2xl border border-border bg-cream/60"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : faq.id)}
                    className="flex w-full items-center justify-between p-4 text-start text-sm font-extrabold text-ink"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-purple transition",
                        open && "rotate-180"
                      )}
                    />
                  </button>
                  {open && (
                    <div className="border-t border-border px-4 py-3 text-sm leading-relaxed text-muted">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
