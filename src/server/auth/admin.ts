import "server-only";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { after } from "next/server";
import { prisma } from "@/server/db";
import { sendTelegramAlert } from "@/server/notify/telegram";

const COOKIE_NAME =
  process.env.NODE_ENV === "production"
    ? "__Host-koro_admin"
    : "koro_admin_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours absolute
const IDLE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours idle
const MAX_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const DUMMY_HASH =
  "$2a$12$C6UzMDM.H6dfI/f/IKcEeO9qQ0F4Z7J4M0Y0Z0Z0Z0Z0Z0Z0Z0Z0Z";

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export async function getCurrentAdmin() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash },
    include: { admin: true },
  });

  if (!session) return null;
  const now = Date.now();
  if (
    session.expiresAt.getTime() < now ||
    now - session.lastSeenAt.getTime() > IDLE_TTL_MS
  ) {
    await prisma.adminSession
      .delete({ where: { id: session.id } })
      .catch(() => {});
    return null;
  }

  // Touch lastSeenAt at most once per 5 minutes to avoid write amplification
  if (now - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    void prisma.adminSession
      .update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(now) },
      })
      .catch(() => {});
  }

  return {
    id: session.admin.id,
    email: session.admin.email,
    name: session.admin.name,
    mustChangePassword: session.admin.mustChangePassword,
    sessionId: session.id,
  };
}

export async function requireAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new Error("UNAUTHORIZED_ADMIN");
  }
  return admin;
}

export async function loginAdminWithPassword(
  emailInput: string,
  password: string
): Promise<{ ok: boolean; mustChangePassword?: boolean; error?: string }> {
  const email = emailInput.trim().toLowerCase();
  const admin = await prisma.admin.findUnique({ where: { email } });

  if (!admin) {
    await bcrypt.compare(password, DUMMY_HASH);
    return { ok: false, error: "بيانات الدخول غير صحيحة." };
  }

  if (admin.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
    const mins = Math.ceil((admin.lockedUntil.getTime() - Date.now()) / 60000);
    return {
      ok: false,
      error: `تم قفل الدخول مؤقتاً بعد ٥ محاولات خاطئة. حاولي بعد ${mins} دقيقة.`,
    };
  }

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) {
    const nextAttempts = admin.failedAttempts + 1;
    const lockedUntil =
      nextAttempts >= MAX_ATTEMPTS
        ? new Date(Date.now() + BASE_LOCKOUT_MS)
        : null;

    await prisma.admin.update({
      where: { id: admin.id },
      data: {
        failedAttempts: nextAttempts,
        lockedUntil,
      },
    });

    if (lockedUntil) {
      const sendLockoutAlert = () =>
        sendTelegramAlert(
          `⚠️ <b>تنبيه أمان — Koroshina Admin</b>\nتم قفل حساب الأدمن (${email}) لمدة ١٥ دقيقة بعد ٥ محاولات دخول خاطئة.`
        ).catch(() => {});
      try {
        after(sendLockoutAlert);
      } catch {
        void sendLockoutAlert();
      }
      return {
        ok: false,
        error: "تم قفل الحساب مؤقتاً لمدة ١٥ دقيقة بعد ٥ محاولات خاطئة.",
      };
    }

    return { ok: false, error: "بيانات الدخول غير صحيحة." };
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.$transaction([
    prisma.admin.update({
      where: { id: admin.id },
      data: {
        failedAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    }),
    prisma.adminSession.create({
      data: {
        tokenHash,
        adminId: admin.id,
        expiresAt,
      },
    }),
  ]);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
  });

  return { ok: true, mustChangePassword: admin.mustChangePassword };
}

export async function changeAdminPassword(
  adminId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const admin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!admin) return { ok: false, error: "الحساب غير موجود." };

  const valid = await bcrypt.compare(currentPassword, admin.passwordHash);
  if (!valid) {
    return { ok: false, error: "كلمة المرور الحالية غير صحيحة." };
  }

  if (newPassword.length < 10) {
    return {
      ok: false,
      error: "كلمة المرور الجديدة يجب أن تكون ١٠ أحرف على الأقل.",
    };
  }

  const newHash = await bcrypt.hash(newPassword, 12);
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  // Rotate password, revoke ALL old sessions, issue a fresh session
  await prisma.$transaction([
    prisma.admin.update({
      where: { id: adminId },
      data: { passwordHash: newHash, mustChangePassword: false },
    }),
    prisma.adminSession.deleteMany({ where: { adminId } }),
    prisma.adminSession.create({
      data: { tokenHash, adminId, expiresAt },
    }),
  ]);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
  });

  return { ok: true };
}

export async function logoutAdminSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(COOKIE_NAME)?.value;
  if (rawToken) {
    await prisma.adminSession
      .deleteMany({ where: { tokenHash: hashToken(rawToken) } })
      .catch(() => {});
  }
  cookieStore.delete(COOKIE_NAME);
}
