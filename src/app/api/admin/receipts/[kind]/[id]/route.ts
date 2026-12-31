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

  // Proxy the authenticated image server-side so:
  // 1) The signed Cloudinary URL is never exposed to the browser,
  // 2) `Content-Disposition: inline` guarantees <img> rendering (private_download_url sends attachment),
  // 3) No cross-origin CSP/redirect issues.
  const upstream = await fetch(signedUrl, { cache: "no-store" });
  if (!upstream.ok) {
    console.error("Cloudinary receipt fetch failed:", upstream.status, publicId);
    return NextResponse.json(
      { error: "Failed to load receipt image" },
      { status: 502 }
    );
  }

  const contentType =
    upstream.headers.get("content-type") ||
    (format === "png"
      ? "image/png"
      : format === "webp"
        ? "image/webp"
        : "image/jpeg");
  const buffer = await upstream.arrayBuffer();

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
