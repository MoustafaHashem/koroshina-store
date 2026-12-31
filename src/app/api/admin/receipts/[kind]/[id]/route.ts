import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { getCurrentAdmin } from "@/server/auth/admin";
import { getSignedReceiptUrl } from "@/server/media/cloudinary";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ kind: string; id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { kind, id } = await context.params;
  let publicId: string | null = null;
  let format = "jpg";

  if (kind === "order") {
    const order = await prisma.order.findUnique({
      where: { id },
      select: { receiptPublicId: true, receiptFormat: true },
    });
    publicId = order?.receiptPublicId ?? null;
    format = order?.receiptFormat ?? "jpg";
  } else if (kind === "course") {
    const reg = await prisma.courseRegistration.findUnique({
      where: { id },
      select: { receiptPublicId: true, receiptFormat: true },
    });
    publicId = reg?.receiptPublicId ?? null;
    format = reg?.receiptFormat ?? "jpg";
  } else if (kind === "review") {
    const img = await prisma.reviewImage.findUnique({
      where: { id },
      select: { publicId: true },
    });
    publicId = img?.publicId ?? null;
    format = "jpg";
  }

  if (!publicId) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  const signedUrl = getSignedReceiptUrl(publicId, format, 300);
  return NextResponse.redirect(signedUrl, {
    status: 302,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Referrer-Policy": "no-referrer",
    },
  });
}
