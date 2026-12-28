import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { auth } from "@/server/auth/customer";
import { checkRateLimit, getClientIpHash } from "@/server/security/rate-limit";

const reviewSchema = z.object({
  productId: z.string().optional(),
  authorName: z.string().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(3).max(800),
});

export async function POST(req: Request) {
  try {
    const ipHash = await getClientIpHash();
    const rl = await checkRateLimit(`review:${ipHash}`, 3, 60 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "تم إرسال عدة تقييمات مؤخراً. يرجى المحاولة لاحقاً." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "يرجى استكمال بيانات التقييم بشكل صحيح." },
        { status: 400 }
      );
    }

    const session = await auth().catch(() => null);
    const created = await prisma.review.create({
      data: {
        productId: parsed.data.productId,
        userId: session?.user?.id,
        authorName: parsed.data.authorName.trim(),
        rating: parsed.data.rating,
        comment: parsed.data.comment.trim(),
        status: "PENDING",
        ipHash,
      },
    });

    return NextResponse.json({ ok: true, id: created.id });
  } catch (err) {
    console.error("Submit review error:", err);
    return NextResponse.json(
      { error: "تعذر إرسال التقييم حالياً." },
      { status: 500 }
    );
  }
}
