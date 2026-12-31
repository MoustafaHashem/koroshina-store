import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { auth } from "@/server/auth/customer";
import { getCurrentAdmin } from "@/server/auth/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [session, admin] = await Promise.all([
      auth().catch(() => null),
      getCurrentAdmin().catch(() => null),
    ]);

    const isAdmin = Boolean(admin);

    const [
      categories,
      subSections,
      optionPresets,
      productsRaw,
      heroSlides,
      discounts,
      coupons,
      shippingZones,
      settingsRow,
      reviewsRaw,
      courseRow,
      pages,
      faqs,
    ] = await Promise.all([
      prisma.category.findMany({
        where: isAdmin ? undefined : { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.subSection.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.optionPreset.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.product.findMany({
        where: isAdmin ? undefined : { status: "ACTIVE" },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          options: { orderBy: { sortOrder: "asc" } },
          variants: true,
          reviews: { where: { status: "APPROVED" }, select: { rating: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.heroSlide.findMany({
        where: isAdmin ? undefined : { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.discount.findMany({
        where: isAdmin ? undefined : { isActive: true },
        orderBy: { createdAt: "desc" },
      }),
      // NEVER expose coupon codes to non-admin visitors!
      isAdmin
        ? prisma.coupon.findMany({ orderBy: { createdAt: "desc" } })
        : Promise.resolve([]),
      prisma.shippingZone.findMany({
        where: isAdmin ? undefined : { isCovered: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.storeSetting.findUnique({ where: { id: 1 } }),
      prisma.review.findMany({
        where: isAdmin ? undefined : { status: "APPROVED" },
        include: { images: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.course.findUnique({ where: { id: "koroshina-classes" } }),
      prisma.page.findMany({
        where: isAdmin ? undefined : { isPublished: true },
        orderBy: { slug: "asc" },
      }),
      prisma.faqItem.findMany({
        where: isAdmin ? undefined : { isActive: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    const products = productsRaw.map((p) => {
      const ratingCount = p.reviews.length;
      const ratingAvg =
        ratingCount > 0
          ? Number(
              (
                p.reviews.reduce((a, r) => a + r.rating, 0) / ratingCount
              ).toFixed(1)
            )
          : 0;
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        slug: p.slug,
        shortDescription: p.shortDescription,
        details: p.details,
        categoryId: p.categoryId,
        subSectionId: p.subSectionId ?? undefined,
        price: p.price,
        compareAtPrice: p.compareAtPrice ?? undefined,
        fulfillment: p.fulfillment,
        outOfStockBehavior: p.outOfStockBehavior,
        leadTimeMinDays: p.leadTimeMinDays ?? undefined,
        leadTimeMaxDays: p.leadTimeMaxDays ?? undefined,
        // Never leak internal materials cost settings to non-admin shoppers
        materialsCostType: isAdmin ? (p.materialsCostType ?? undefined) : undefined,
        materialsCostValue: isAdmin ? (p.materialsCostValue ?? undefined) : undefined,
        allowCustomName: p.allowCustomName,
        customNameMaxLen: p.customNameMaxLen,
        allowNotes: p.allowNotes,
        isBestSeller: p.isBestSeller,
        isNewArrival: p.isNewArrival,
        status: p.status,
        images: p.images.map((img) => img.url),
        options: p.options.map((o) => ({
          id: o.id,
          type: o.type,
          label: o.label,
          hexColor: o.hexColor ?? undefined,
          priceDelta: o.priceDelta,
          isAvailable: o.isAvailable,
        })),
        variants: p.variants.map((v) => ({
          id: v.id,
          colorOptionId: v.colorOptionId ?? undefined,
          sizeOptionId: v.sizeOptionId ?? undefined,
          stock: v.stock,
          sku: v.sku ?? undefined,
        })),
        ratingAvg,
        ratingCount,
        createdAt: p.createdAt.toISOString(),
      };
    });

    // Customer data if logged in via Google OAuth
    let customer = null;
    let wishlist: string[] = [];
    let loyaltyTransactions: Array<{
      id: string;
      userId: string;
      orderNumber?: string;
      type: string;
      points: number;
      balanceAfter: number;
      note: string;
      createdAt: string;
    }> = [];
    let customerOrders: unknown[] = [];

    if (session?.user?.id) {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        include: {
          addresses: true,
          wishlist: true,
          loyaltyTransactions: {
            orderBy: { createdAt: "desc" },
            include: { order: { select: { orderNumber: true } } },
          },
          orders: {
            include: { items: true, history: { orderBy: { createdAt: "asc" } } },
            orderBy: { createdAt: "desc" },
          },
        },
      });
      if (user) {
        customer = {
          id: user.id,
          name: user.name ?? "عميلة Koroshina",
          email: user.email ?? "",
          phone: user.phone ?? "",
          avatar: user.image ?? undefined,
          pointsBalance: user.pointsBalance,
          addresses: user.addresses.map((a) => ({
            id: a.id,
            label: a.label,
            recipientName: a.recipientName,
            phone: a.phone,
            governorate: a.governorate,
            area: a.area ?? undefined,
            line: a.line,
            isDefault: a.isDefault,
          })),
        };
        wishlist = user.wishlist.map((w) => w.productId);
        loyaltyTransactions = user.loyaltyTransactions.map((tx) => ({
          id: tx.id,
          userId: tx.userId,
          orderNumber: tx.order?.orderNumber,
          type: tx.type,
          points: tx.points,
          balanceAfter: tx.balanceAfter,
          note: tx.note,
          createdAt: tx.createdAt.toISOString(),
        }));
        customerOrders = user.orders.map((o) => ({
          ...o,
          receiptPublicId: undefined,
          receiptDataUrl: undefined,
          pointsAwarded: Boolean(o.pointsAwardedAt),
          stockReleased: Boolean(o.stockReleasedAt),
          termsAcceptedAt: o.termsAcceptedAt.toISOString(),
          createdAt: o.createdAt.toISOString(),
          history: o.history.map((h) => ({
            ...h,
            createdAt: h.createdAt.toISOString(),
          })),
        }));
      }
    }

    // Admin-only data
    let adminOrders: unknown[] = [];
    let courseRegistrations: unknown[] = [];
    if (isAdmin) {
      const [ords, regs] = await Promise.all([
        prisma.order.findMany({
          include: { items: true, history: { orderBy: { createdAt: "asc" } } },
          orderBy: { createdAt: "desc" },
        }),
        prisma.courseRegistration.findMany({
          orderBy: { createdAt: "desc" },
        }),
      ]);
      adminOrders = ords.map((o) => ({
        ...o,
        receiptDataUrl: o.receiptPublicId
          ? `/api/admin/receipts/order/${o.id}`
          : undefined,
        pointsAwarded: Boolean(o.pointsAwardedAt),
        stockReleased: Boolean(o.stockReleasedAt),
        termsAcceptedAt: o.termsAcceptedAt.toISOString(),
        createdAt: o.createdAt.toISOString(),
        history: o.history.map((h) => ({
          ...h,
          createdAt: h.createdAt.toISOString(),
        })),
      }));
      courseRegistrations = regs.map((r) => ({
        ...r,
        receiptDataUrl: r.receiptPublicId
          ? `/api/admin/receipts/course/${r.id}`
          : undefined,
        createdAt: r.createdAt.toISOString(),
      }));
    }

    return NextResponse.json({
      categories,
      subSections,
      optionPresets,
      products,
      heroSlides,
      discounts: discounts.map((d) => ({
        id: d.id,
        name: d.name,
        scope: d.scope,
        categoryId: d.categoryId ?? undefined,
        subSectionId: d.subSectionId ?? undefined,
        productId: d.productId ?? undefined,
        type: d.type,
        value: d.value,
        isActive: d.isActive,
        startsAt: d.startsAt?.toISOString(),
        endsAt: d.endsAt?.toISOString(),
      })),
      coupons: coupons.map((c) => ({
        id: c.id,
        code: c.code,
        type: c.type,
        value: c.value,
        maxDiscount: c.maxDiscount ?? undefined,
        minSubtotal: c.minSubtotal ?? undefined,
        scope: c.scope,
        categoryId: c.categoryId ?? undefined,
        subSectionId: c.subSectionId ?? undefined,
        productId: c.productId ?? undefined,
        usageLimit: c.usageLimit ?? undefined,
        perCustomerLimit: c.perCustomerLimit ?? undefined,
        usedCount: c.usedCount,
        isActive: c.isActive,
        startsAt: c.startsAt?.toISOString(),
        endsAt: c.endsAt?.toISOString(),
      })),
      shippingZones: shippingZones.map((z) => ({
        id: z.id,
        governorate: z.governorate,
        area: z.area ?? undefined,
        fee: z.fee,
        etaMinDays: z.etaMinDays,
        etaMaxDays: z.etaMaxDays,
        isCovered: z.isCovered,
        codAvailable: z.codAvailable,
        sortOrder: z.sortOrder,
      })),
      settings: settingsRow,
      reviews: reviewsRaw.map((r) => ({
        id: r.id,
        productId: r.productId ?? undefined,
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment,
        images: r.images.map((i) =>
          i.deliveryType === "authenticated" && isAdmin
            ? `/api/admin/receipts/review/${i.id}`
            : i.url
        ),
        status: r.status,
        isVerifiedBuyer: r.isVerifiedBuyer,
        isFeatured: r.isFeatured,
        createdAt: r.createdAt.toISOString(),
      })),
      course: courseRow,
      pages: pages.map((p) => ({
        slug: p.slug,
        kind: p.kind,
        title: p.title,
        content: p.content,
        version: p.version,
        updatedAt: p.updatedAt.toISOString(),
      })),
      faqs,
      isCustomerLoggedIn: Boolean(customer),
      customer,
      wishlist,
      loyaltyTransactions,
      orders: isAdmin ? adminOrders : customerOrders,
      courseRegistrations,
      isAdminLoggedIn: isAdmin,
    });
  } catch (err) {
    console.error("Bootstrap error:", err);
    return NextResponse.json(
      { error: "Failed to load store data" },
      { status: 500 }
    );
  }
}
