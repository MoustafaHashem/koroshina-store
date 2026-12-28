import { NextResponse } from "next/server";
import { z } from "zod";
import { loginAdminWithPassword } from "@/server/auth/admin";
import { checkRateLimit, getClientIpHash } from "@/server/security/rate-limit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const ipHash = await getClientIpHash();
    const rl = await checkRateLimit(`admin-login:${ipHash}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: "محاولات كثيرة جداً. يرجى الانتظار ١٥ دقيقة." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "بيانات الدخول غير صالحة." },
        { status: 400 }
      );
    }

    const res = await loginAdminWithPassword(
      parsed.data.email,
      parsed.data.password
    );
    return NextResponse.json(res, { status: res.ok ? 200 : 401 });
  } catch (err) {
    console.error("Admin login error:", err);
    return NextResponse.json(
      { ok: false, error: "حدث خطأ غير متوقع." },
      { status: 500 }
    );
  }
}
