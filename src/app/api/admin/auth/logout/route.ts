import { NextResponse } from "next/server";
import { logoutAdminSession } from "@/server/auth/admin";

export async function POST() {
  await logoutAdminSession();
  return NextResponse.json({ ok: true });
}
