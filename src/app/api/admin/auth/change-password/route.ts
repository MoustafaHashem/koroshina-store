import { NextResponse } from "next/server";
import { z } from "zod";
import { changeAdminPassword, getCurrentAdmin } from "@/server/auth/admin";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10, "كلمة المرور يجب أن تكون ١٠ أحرف على الأقل."),
});

export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة." },
        { status: 400 }
      );
    }

    const res = await changeAdminPassword(
      admin.id,
      parsed.data.currentPassword,
      parsed.data.newPassword
    );
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json(
      { error: "تعذر تحديث كلمة المرور حالياً." },
      { status: 500 }
    );
  }
}
