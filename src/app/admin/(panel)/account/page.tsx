"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";

export default function AdminAccountPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword.length < 10) {
      setError("كلمة المرور الجديدة يجب أن تكون ١٠ أحرف على الأقل.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "تعذر تغيير كلمة المرور.");
        return;
      }
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      router.refresh();
    } catch {
      setError("حدث خطأ في الاتصال.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple/10 text-purple">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-ink">
            الأمان وتغيير كلمة المرور
          </h1>
          <p className="text-xs text-muted">
            تغيير كلمة المرور يُلغي جميع الجلسات القديمة تلقائياً.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-border bg-surface p-6 shadow-2xs"
      >
        <div>
          <label className="mb-1 block text-xs font-bold text-ink">
            كلمة المرور الحالية
          </label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-ink">
            كلمة المرور الجديدة (١٠ أحرف على الأقل)
          </label>
          <input
            type="password"
            required
            minLength={10}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-ink">
            تأكيد كلمة المرور الجديدة
          </label>
          <input
            type="password"
            required
            minLength={10}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm outline-none focus:border-purple"
          />
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
            {error}
          </p>
        )}

        {success && (
          <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
            <ShieldCheck className="h-4 w-4" />
            تم تحديث كلمة المرور بنجاح!
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-purple py-3 text-sm font-extrabold text-white transition hover:bg-plum disabled:opacity-50"
        >
          {submitting ? "جاري التحديث..." : "حفظ كلمة المرور الجديدة"}
        </button>
      </form>
    </div>
  );
}
