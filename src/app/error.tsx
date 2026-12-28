"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
      <div className="max-w-md rounded-3xl border border-border bg-surface p-8 shadow-sm">
        <h1 className="text-xl font-extrabold text-plum">
          حدث خطأ غير متوقع 💜
        </h1>
        <p className="mt-2 text-sm text-muted">
          نعتذر عن هذا العطل المؤقت. يرجى المحاولة مرة أخرى أو العودة للصفحة
          الرئيسية.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl bg-purple px-5 py-2.5 text-sm font-extrabold text-white hover:bg-plum"
          >
            إعادة المحاولة
          </button>
          <Link
            href="/"
            className="rounded-xl border border-border bg-cream px-5 py-2.5 text-sm font-bold text-ink"
          >
            الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
