import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { auth } from "@/server/auth/customer";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  try {
    const { action, payload } = await req.json();

    switch (action) {
      case "toggleWishlist": {
        const productId = String(payload.productId);
        const existing = await prisma.wishlistItem.findUnique({
          where: { userId_productId: { userId, productId } },
        });
        if (existing) {
          await prisma.wishlistItem.delete({ where: { id: existing.id } });
        } else {
          await prisma.wishlistItem.create({ data: { userId, productId } });
        }
        return NextResponse.json({ ok: true });
      }

      case "addAddress": {
        if (payload.isDefault) {
          await prisma.address.updateMany({
            where: { userId },
            data: { isDefault: false },
          });
        }
        const addr = await prisma.address.create({
          data: {
            userId,
            label: String(payload.label),
            recipientName: String(payload.recipientName),
            phone: String(payload.phone),
            governorate: String(payload.governorate),
            area: payload.area ? String(payload.area) : undefined,
            line: String(payload.line),
            isDefault: Boolean(payload.isDefault),
          },
        });
        return NextResponse.json({ ok: true, address: addr });
      }

      case "deleteAddress": {
        await prisma.address.deleteMany({
          where: { id: String(payload.id), userId },
        });
        return NextResponse.json({ ok: true });
      }

      case "setDefaultAddress": {
        const id = String(payload.id);
        await prisma.$transaction([
          prisma.address.updateMany({
            where: { userId },
            data: { isDefault: false },
          }),
          prisma.address.updateMany({
            where: { id, userId },
            data: { isDefault: true },
          }),
        ]);
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (err) {
    console.error("Account action error:", err);
    return NextResponse.json({ error: "Operation failed" }, { status: 500 });
  }
}
