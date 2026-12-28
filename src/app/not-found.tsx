import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
      <BrandLogo size="lg" />
      <h1 className="mt-6 text-4xl font-extrabold text-plum">٤٠٤</h1>
      <p className="mt-2 text-base font-bold text-ink">
        الصفحة التي تبحثين عنها غير موجودة
      </p>
      <p className="mt-1 text-sm text-muted">
        ربما تم نقلها أو حذفها، يمكنك العودة للمتجر وتصفح أحدث القطع 💜
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          href="/"
          className="rounded-xl bg-purple px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-plum"
        >
          العودة للرئيسية
        </Link>
        <Link
          href="/shop"
          className="rounded-xl border border-purple/30 bg-surface px-6 py-3 text-sm font-bold text-purple transition hover:bg-cream-dark"
        >
          تصفح المتجر
        </Link>
      </div>
    </div>
  );
}
