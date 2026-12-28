import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { getCurrentAdmin } from "@/server/auth/admin";
import { ALLOWED_TRANSITIONS } from "@/lib/status";
import { normalizeEgyptPhone } from "@/lib/format";
import type { OrderStatus } from "@/types/domain";

export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { action, payload } = await req.json();

    switch (action) {
      case "transitionOrderStatus": {
        const { orderId, toStatus, note, trackingNumber, depositForfeited } =
          payload as {
            orderId: string;
            toStatus: OrderStatus;
            note?: string;
            trackingNumber?: string;
            depositForfeited?: boolean;
          };

        const result = await prisma.$transaction(async (tx) => {
          const order = await tx.order.findUnique({
            where: { id: orderId },
            include: { items: true },
          });
          if (!order) throw new Error("الطلب غير موجود.");

          const allowed = ALLOWED_TRANSITIONS[order.status as OrderStatus];
          if (!allowed.includes(toStatus)) {
            throw new Error("هذا الانتقال غير مسموح به لحالة الطلب الحالية.");
          }

          let stockReleasedAt = order.stockReleasedAt;
          let pointsAwardedAt = order.pointsAwardedAt;

          // Release stock + refund redeemed points
          const shouldRelease =
            (toStatus === "DEPOSIT_REJECTED" ||
              toStatus === "CANCELLED" ||
              toStatus === "REFUSED_DELIVERY") &&
            !order.stockReleasedAt;

          if (shouldRelease) {
            stockReleasedAt = new Date();
            for (const item of order.items) {
              if (item.variantId && item.reservedQty > 0) {
                await tx.productVariant.update({
                  where: { id: item.variantId },
                  data: { stock: { increment: item.reservedQty } },
                });
              }
            }
            if (order.userId && order.pointsRedeemed > 0) {
              const u = await tx.user.update({
                where: { id: order.userId },
                data: { pointsBalance: { increment: order.pointsRedeemed } },
              });
              await tx.loyaltyTransaction.create({
                data: {
                  userId: order.userId,
                  orderId: order.id,
                  type: "REDEEM_REFUND",
                  points: order.pointsRedeemed,
                  balanceAfter: u.pointsBalance,
                  note: `استرداد نقاط الطلب ${order.orderNumber}`,
                },
              });
            }
          }

          // Credit points on DELIVERED (idempotent)
          if (
            toStatus === "DELIVERED" &&
            order.userId &&
            !order.pointsAwardedAt &&
            order.pointsEarned > 0
          ) {
            pointsAwardedAt = new Date();
            const u = await tx.user.update({
              where: { id: order.userId },
              data: { pointsBalance: { increment: order.pointsEarned } },
            });
            await tx.loyaltyTransaction.create({
              data: {
                userId: order.userId,
                orderId: order.id,
                type: "EARN",
                points: order.pointsEarned,
                balanceAfter: u.pointsBalance,
                note: `نقاط مكتسبة عند تسليم الطلب ${order.orderNumber}`,
              },
            });
          }

          // Reverse earned points on RETURNED
          if (
            toStatus === "RETURNED" &&
            order.userId &&
            order.pointsAwardedAt &&
            order.pointsEarned > 0
          ) {
            pointsAwardedAt = null;
            const currentUser = await tx.user.findUnique({
              where: { id: order.userId },
            });
            const nextBal = Math.max(
              0,
              (currentUser?.pointsBalance ?? 0) - order.pointsEarned
            );
            await tx.user.update({
              where: { id: order.userId },
              data: { pointsBalance: nextBal },
            });
            await tx.loyaltyTransaction.create({
              data: {
                userId: order.userId,
                orderId: order.id,
                type: "EARN_REVERSAL",
                points: -order.pointsEarned,
                balanceAfter: nextBal,
                note: `خصم نقاط بسبب مرتجع الطلب ${order.orderNumber}`,
              },
            });
          }

          await tx.order.update({
            where: { id: order.id },
            data: {
              status: toStatus,
              stockReleasedAt,
              pointsAwardedAt,
              trackingNumber: trackingNumber ?? order.trackingNumber,
              depositForfeited:
                depositForfeited ??
                (toStatus === "REFUSED_DELIVERY" ? true : order.depositForfeited),
            },
          });

          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              fromStatus: order.status,
              toStatus,
              note,
              actor: admin.name,
              adminId: admin.id,
            },
          });

          return { ok: true };
        });

        return NextResponse.json(result);
      }

      case "createManualOrder": {
        const latest = await prisma.order.findFirst({
          orderBy: { seq: "desc" },
          select: { seq: true, orderNumber: true },
        });
        const parsedLast = latest?.orderNumber
          ? parseInt(latest.orderNumber.replace(/\D/g, ""), 10) || 1000
          : 1000;
        const nextNum = Math.max(1001 + (latest?.seq ?? 0), parsedLast + 1);
        const orderNumber = `KORO-${nextNum}`;

        const created = await prisma.order.create({
          data: {
            orderNumber,
            source: payload.source || "WHATSAPP",
            customerName: String(payload.customerName).trim(),
            phone: normalizeEgyptPhone(String(payload.phone)),
            governorate: String(payload.governorate),
            addressLine: String(payload.addressLine || "طلب يدوي عبر المحادثة"),
            shippingZoneFee: Number(payload.shippingZoneFee) || 0,
            shippingCharged: Number(payload.shippingCharged) || 0,
            subtotal: Number(payload.subtotal) || 0,
            discountTotal: Number(payload.discountTotal) || 0,
            discountSource: payload.discountSource || "NONE",
            discountLabel: payload.discountLabel,
            total: Number(payload.total) || 0,
            depositAmount: Number(payload.depositAmount) || 0,
            amountDueNow: Number(payload.amountDueNow) || 0,
            remainderCOD: Number(payload.remainderCOD) || 0,
            paymentChannel: payload.paymentChannel || "INSTAPAY",
            paymentPlan: payload.paymentPlan || "DEPOSIT_COD",
            status: "CONFIRMED",
            items: {
              create: (payload.items || []).map(
                (it: Record<string, unknown>) => ({
                  productId: it.productId ? String(it.productId) : undefined,
                  productName: String(it.productName),
                  productCode: String(it.productCode),
                  image: String(it.image),
                  colorLabel: it.colorLabel ? String(it.colorLabel) : undefined,
                  sizeLabel: it.sizeLabel ? String(it.sizeLabel) : undefined,
                  unitBasePrice: Number(it.unitBasePrice) || 0,
                  optionsDelta: Number(it.optionsDelta) || 0,
                  unitPrice: Number(it.unitPrice) || 0,
                  unitDiscount: Number(it.unitDiscount) || 0,
                  quantity: Number(it.quantity) || 1,
                  lineTotal: Number(it.lineTotal) || 0,
                  fulfillment: it.fulfillment || "MADE_TO_ORDER",
                  materialsCostPerUnit: Number(it.materialsCostPerUnit) || 0,
                })
              ),
            },
            history: {
              create: {
                toStatus: "CONFIRMED",
                actor: `${admin.name} (أوردر يدوي)`,
                adminId: admin.id,
              },
            },
          },
        });
        return NextResponse.json({ ok: true, id: created.id, orderNumber });
      }

      case "upsertProduct": {
        const p = payload;
        const existing = await prisma.product.findUnique({ where: { id: p.id } });
        if (existing) {
          await prisma.product.update({
            where: { id: p.id },
            data: {
              code: p.code,
              name: p.name,
              shortDescription: p.shortDescription,
              details: p.details,
              categoryId: p.categoryId,
              subSectionId: p.subSectionId || null,
              price: p.price,
              compareAtPrice: p.compareAtPrice ?? null,
              fulfillment: p.fulfillment,
              outOfStockBehavior: p.outOfStockBehavior,
              leadTimeMinDays: p.leadTimeMinDays ?? null,
              leadTimeMaxDays: p.leadTimeMaxDays ?? null,
              materialsCostType: p.materialsCostType ?? null,
              materialsCostValue: p.materialsCostValue ?? null,
              allowCustomName: Boolean(p.allowCustomName),
              allowNotes: p.allowNotes !== false,
              isBestSeller: Boolean(p.isBestSeller),
              isNewArrival: Boolean(p.isNewArrival),
              status: p.status || "ACTIVE",
            },
          });
          if (Array.isArray(p.images) && p.images.length > 0) {
            await prisma.productImage.deleteMany({ where: { productId: p.id } });
            await prisma.productImage.createMany({
              data: p.images.map((url: string, idx: number) => ({
                productId: p.id,
                url,
                alt: p.name,
                sortOrder: idx,
              })),
            });
          }
          if (Array.isArray(p.options)) {
            await prisma.productOption.deleteMany({ where: { productId: p.id } });
            if (p.options.length > 0) {
              await prisma.productOption.createMany({
                data: p.options.map(
                  (o: Record<string, unknown>, idx: number) => ({
                    productId: p.id,
                    type: o.type as "COLOR" | "SIZE",
                    label: String(o.label),
                    hexColor: o.hexColor ? String(o.hexColor) : undefined,
                    priceDelta: Number(o.priceDelta) || 0,
                    isAvailable: o.isAvailable !== false,
                    sortOrder: idx,
                  })
                ),
              });
            }
          }
        } else {
          await prisma.product.create({
            data: {
              code: p.code,
              name: p.name,
              slug: p.slug,
              shortDescription: p.shortDescription,
              details: p.details,
              categoryId: p.categoryId,
              subSectionId: p.subSectionId || null,
              price: p.price,
              compareAtPrice: p.compareAtPrice ?? null,
              fulfillment: p.fulfillment,
              outOfStockBehavior: p.outOfStockBehavior,
              leadTimeMinDays: p.leadTimeMinDays ?? null,
              leadTimeMaxDays: p.leadTimeMaxDays ?? null,
              materialsCostType: p.materialsCostType ?? null,
              materialsCostValue: p.materialsCostValue ?? null,
              allowCustomName: Boolean(p.allowCustomName),
              allowNotes: p.allowNotes !== false,
              isBestSeller: Boolean(p.isBestSeller),
              isNewArrival: Boolean(p.isNewArrival),
              status: p.status || "ACTIVE",
              images: {
                create: (p.images || []).map((url: string, idx: number) => ({
                  url,
                  alt: p.name,
                  sortOrder: idx,
                })),
              },
              options: {
                create: (p.options || []).map(
                  (o: Record<string, unknown>, idx: number) => ({
                    type: o.type as "COLOR" | "SIZE",
                    label: String(o.label),
                    hexColor: o.hexColor ? String(o.hexColor) : undefined,
                    priceDelta: Number(o.priceDelta) || 0,
                    isAvailable: o.isAvailable !== false,
                    sortOrder: idx,
                  })
                ),
              },
            },
          });
        }
        return NextResponse.json({ ok: true });
      }

      case "deleteProduct": {
        await prisma.product.delete({ where: { id: String(payload.id) } });
        return NextResponse.json({ ok: true });
      }

      case "addSubSection": {
        const count = await prisma.subSection.count({
          where: { categoryId: String(payload.categoryId) },
        });
        await prisma.subSection.create({
          data: {
            categoryId: String(payload.categoryId),
            name: String(payload.name).trim(),
            slug: `sub-${Date.now().toString().slice(-6)}`,
            sortOrder: count + 1,
          },
        });
        return NextResponse.json({ ok: true });
      }

      case "deleteSubSection": {
        await prisma.subSection.delete({ where: { id: String(payload.id) } });
        return NextResponse.json({ ok: true });
      }

      case "upsertDiscount": {
        const d = payload;
        const existing = await prisma.discount.findUnique({ where: { id: d.id } });
        if (existing) {
          await prisma.discount.update({
            where: { id: d.id },
            data: {
              name: d.name,
              scope: d.scope,
              categoryId: d.categoryId ?? null,
              subSectionId: d.subSectionId ?? null,
              productId: d.productId ?? null,
              type: d.type,
              value: d.value,
              isActive: Boolean(d.isActive),
            },
          });
        } else {
          await prisma.discount.create({
            data: {
              name: d.name,
              scope: d.scope,
              categoryId: d.categoryId ?? null,
              subSectionId: d.subSectionId ?? null,
              productId: d.productId ?? null,
              type: d.type,
              value: d.value,
              isActive: Boolean(d.isActive),
            },
          });
        }
        return NextResponse.json({ ok: true });
      }

      case "deleteDiscount": {
        await prisma.discount.delete({ where: { id: String(payload.id) } });
        return NextResponse.json({ ok: true });
      }

      case "upsertCoupon": {
        const c = payload;
        const usageLimit =
          c.usageLimit !== undefined && c.usageLimit !== null && Number(c.usageLimit) > 0
            ? Math.floor(Number(c.usageLimit))
            : null;
        await prisma.coupon.upsert({
          where: { code: String(c.code).toUpperCase() },
          update: {
            type: c.type,
            value: c.value,
            usageLimit,
            perCustomerLimit: 1,
            isActive: Boolean(c.isActive),
          },
          create: {
            code: String(c.code).toUpperCase(),
            type: c.type,
            value: c.value,
            scope: c.scope || "STORE",
            usageLimit,
            perCustomerLimit: 1,
            isActive: true,
          },
        });
        return NextResponse.json({ ok: true });
      }

      case "deleteCoupon": {
        await prisma.coupon.delete({ where: { id: String(payload.id) } });
        return NextResponse.json({ ok: true });
      }

      case "updateShippingZone": {
        await prisma.shippingZone.update({
          where: { id: String(payload.id) },
          data: payload.patch,
        });
        return NextResponse.json({ ok: true });
      }

      case "updateSettings": {
        await prisma.storeSetting.update({
          where: { id: 1 },
          data: payload,
        });
        return NextResponse.json({ ok: true });
      }

      case "updatePage": {
        const existing = await prisma.page.findUnique({
          where: { slug: String(payload.slug) },
        });
        if (existing) {
          await prisma.page.update({
            where: { slug: existing.slug },
            data: {
              title: payload.patch.title ?? existing.title,
              content: payload.patch.content ?? existing.content,
              version:
                existing.kind === "POLICY"
                  ? existing.version + 1
                  : existing.version,
            },
          });
        }
        return NextResponse.json({ ok: true });
      }

      case "updateHeroSlide": {
        await prisma.heroSlide.update({
          where: { id: String(payload.id) },
          data: payload.patch,
        });
        return NextResponse.json({ ok: true });
      }

      case "updateReview": {
        await prisma.review.update({
          where: { id: String(payload.id) },
          data: payload.patch,
        });
        return NextResponse.json({ ok: true });
      }

      case "deleteReview": {
        await prisma.review.delete({ where: { id: String(payload.id) } });
        return NextResponse.json({ ok: true });
      }

      case "updateCourseRegistrationStatus": {
        await prisma.courseRegistration.update({
          where: { id: String(payload.id) },
          data: { status: payload.status },
        });
        return NextResponse.json({ ok: true });
      }

      case "adjustCustomerPoints": {
        const delta = Math.trunc(Number(payload.delta) || 0);
        if (!delta) return NextResponse.json({ ok: true });
        const targetUser = payload.userId
          ? await prisma.user.findUnique({ where: { id: String(payload.userId) } })
          : await prisma.user.findFirst({ orderBy: { createdAt: "desc" } });
        if (!targetUser) {
          return NextResponse.json({ error: "لا يوجد عميل مسجل بعد." }, { status: 404 });
        }
        const nextBalance = Math.max(0, targetUser.pointsBalance + delta);
        await prisma.$transaction([
          prisma.user.update({
            where: { id: targetUser.id },
            data: { pointsBalance: nextBalance },
          }),
          prisma.loyaltyTransaction.create({
            data: {
              userId: targetUser.id,
              type: "ADJUSTMENT",
              points: delta,
              balanceAfter: nextBalance,
              note: String(payload.note || "تعديل يدوي من لوحة التحكم"),
            },
          }),
        ]);
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (err) {
    console.error("Admin action error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Operation failed" },
      { status: 500 }
    );
  }
}
