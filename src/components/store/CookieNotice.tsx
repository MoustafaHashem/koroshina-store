"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "koro_cookie_notice_v1";

export function CookieNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {
      // ignore
    }
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed bottom-16 inset-x-3 z-40 mx-auto max-w-xl rounded-2xl border border-gold/50 bg-plum/95 px-4 py-3 text-xs text-white shadow-xl backdrop-blur sm:bottom-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex-1 leading-relaxed text-white/90">
          نستخدم ملفات تعريف الارتباط لتحسين تجربتك وحفظ سلتك وفقاً لـ{" "}
          <Link
            href="/policies/privacy"
            className="font-bold text-gold underline"
          >
            سياسة الخصوصية
          </Link>
          .
        </p>
        <button
          type="button"
          onClick={() => {
            try {
              window.localStorage.setItem(STORAGE_KEY, "1");
            } catch {
              // ignore
            }
            setVisible(false);
          }}
          className="shrink-0 rounded-xl bg-gold px-4 py-1.5 font-extrabold text-plum hover:bg-gold-light"
        >
          حسناً
        </button>
      </div>
    </div>
  );
}
