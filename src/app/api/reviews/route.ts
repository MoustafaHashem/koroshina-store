import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { auth } from "@/server/auth/customer";
import {
  deleteCloudinaryAsset,
  uploadAuthenticatedReviewImage,
} from "@/server/media/cloudinary";
import { checkRateLimit, getClientIpHash } from "@/server/security/rate-limit";

const reviewSchema = z.object({
  productId: z.string().optional(),
  authorName: z.string().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(3).max(800),
  images: z.array(z.string()).max(3).optional(),
  website: z.string().optional(), // honeypot field — must stay empty
});

export async function POST(req: Request) {
  const uploadedPublicIds: string[] = [];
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

    // Silent drop if honeypot is filled by a bot
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return NextResponse.json({ ok: true });
    }

    // Upload up to 3 review images as `authenticated` (hidden until Admin approves)
    const uploadedImages: Array<{ publicId: string; url: string }> = [];
    for (const img of (parsed.data.images ?? []).slice(0, 3)) {
      try {
        const up = await uploadAuthenticatedReviewImage(img, 3 * 1024 * 1024);
        uploadedPublicIds.push(up.publicId);
        uploadedImages.push({ publicId: up.publicId, url: up.url });
      } catch (imgErr) {
        return NextResponse.json(
          {
            error:
              imgErr instanceof Error
                ? imgErr.message
                : "إحدى الصور المرفقة غير صالحة.",
          },
          { status: 400 }
        );
      }
    }

    const session = await auth().catch(() => null);

    // Auto-detect verified buyer if logged-in user has a DELIVERED order containing this product
    let isVerifiedBuyer = false;
    let matchedOrderId: string | undefined;
    if (session?.user?.id && parsed.data.productId) {
      const deliveredOrder = await prisma.order.findFirst({
        where: {
          userId: session.user.id,
          status: "DELIVERED",
          items: { some: { productId: parsed.data.productId } },
        },
        select: { id: true },
      });
      if (deliveredOrder) {
        isVerifiedBuyer = true;
        matchedOrderId = deliveredOrder.id;
      }
    }

    const created = await prisma.review.create({
      data: {
        productId: parsed.data.productId,
        userId: session?.user?.id,
        orderId: matchedOrderId,
        authorName: parsed.data.authorName.trim(),
        rating: parsed.data.rating,
        comment: parsed.data.comment.trim(),
        status: "PENDING",
        isVerifiedBuyer,
        ipHash,
        images: {
          create: uploadedImages.map((img) => ({
            publicId: img.publicId,
            url: img.url,
            deliveryType: "authenticated",
          })),
        },
      },
    });

    return NextResponse.json({ ok: true, id: created.id });
  } catch (err) {
    // Cleanup orphaned uploads on error
    for (const pid of uploadedPublicIds) {
      void deleteCloudinaryAsset(pid, "authenticated").catch(() => {});
    }
    console.error("Submit review error:", err);
    return NextResponse.json(
      { error: "تعذر إرسال التقييم حالياً." },
      { status: 500 }
    );
  }
}
