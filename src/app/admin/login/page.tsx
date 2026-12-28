"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAppStore } from "@/stores/app-store";

export default function AdminLoginPage() {
  const router = useRouter();
  const loginAdmin = useAppStore((s) => s.loginAdmin);
  const [email, setEmail] = useState("admin@koroshina.me");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await loginAdmin(email, password);
      if (!res.ok) {
        setError(res.error ?? "تعذر تسجيل الدخول.");
        return;
      }
      router.push("/admin");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-7 shadow-lg">
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="lg" />
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-purple/10 px-3 py-1 text-xs font-extrabold text-purple">
            <ShieldCheck className="h-4 w-4" />
            لوحة تحكم الإدارة
          </span>
          <h1 className="mt-3 text-xl font-extrabold text-ink">
            تسجيل دخول دينا عمر
          </h1>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              البريد الإلكتروني
            </label>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-end text-sm outline-none focus:border-purple"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              كلمة المرور
            </label>
            <input
              type="password"
              required
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-end text-sm outline-none focus:border-purple"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-plum disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? "جاري التحقق..." : "دخول لوحة التحكم"}</span>
          </button>
        </form>

        <div className="mt-4 text-center">
          <Link href="/" className="text-xs font-bold text-muted hover:text-purple">
            ← العودة للمتجر
          </Link>
        </div>
      </div>
    </div>
  );
}
