import "server-only";
import { prisma } from "@/server/db";
import { ALLOWED_TRANSITIONS } from "@/lib/status";
import type { OrderStatus } from "@/types/domain";

export interface TransitionOrderParams {
  orderId: string;
  toStatus: OrderStatus;
  admin: { id: string; name: string };
  note?: string;
  trackingNumber?: string;
  depositForfeited?: boolean;
  restockOnReturn?: boolean;
}

/**
 * Single authoritative state-machine transition handler for orders.
 * Enforces ALLOWED_TRANSITIONS, idempotent stock release, loyalty point awards
 * ONLY on DELIVERED, reversal on RETURNED, and full audit history.
 */
export async function transitionOrderStatus(params: TransitionOrderParams) {
  const {
    orderId,
    toStatus,
    admin,
    note,
    trackingNumber,
    depositForfeited,
    restockOnReturn,
  } = params;

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw new Error("الطلب غير موجود.");
    }

    const fromStatus = order.status as OrderStatus;
    const allowed = ALLOWED_TRANSITIONS[fromStatus];
    if (!allowed.includes(toStatus)) {
      throw new Error("هذا الانتقال غير مسموح به لحالة الطلب الحالية.");
    }

    let stockReleasedAt = order.stockReleasedAt;
    let pointsAwardedAt = order.pointsAwardedAt;
    const now = new Date();

    // 1. Release stock + refund redeemed points on DEPOSIT_REJECTED / CANCELLED / REFUSED_DELIVERY
    const shouldRelease =
      (toStatus === "DEPOSIT_REJECTED" ||
        toStatus === "CANCELLED" ||
        toStatus === "REFUSED_DELIVERY") &&
      !order.stockReleasedAt;

    if (shouldRelease) {
      stockReleasedAt = now;
      for (const item of order.items) {
        if (item.variantId && item.reservedQty > 0) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.reservedQty } },
          });
        }
      }

      if (order.userId && order.pointsRedeemed > 0) {
        const existingRefund = await tx.loyaltyTransaction.findFirst({
          where: { orderId: order.id, type: "REDEEM_REFUND" },
          select: { id: true },
        });
        if (!existingRefund) {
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
    }

    // 2. Credit points ONLY when reaching DELIVERED (idempotent)
    if (
      toStatus === "DELIVERED" &&
      order.userId &&
      !order.pointsAwardedAt &&
      order.pointsEarned > 0
    ) {
      const existingEarn = await tx.loyaltyTransaction.findFirst({
        where: { orderId: order.id, type: "EARN" },
        select: { id: true },
      });
      if (!existingEarn) {
        pointsAwardedAt = now;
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
    }

    // 3. Reverse earned points on RETURNED (+ optional restock)
    if (toStatus === "RETURNED") {
      if (order.userId && order.pointsAwardedAt && order.pointsEarned > 0) {
        const existingReversal = await tx.loyaltyTransaction.findFirst({
          where: { orderId: order.id, type: "EARN_REVERSAL" },
          select: { id: true },
        });
        if (!existingReversal) {
          pointsAwardedAt = null;
          const currentUser = await tx.user.findUnique({
            where: { id: order.userId },
            select: { pointsBalance: true },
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
      }

      if (restockOnReturn && !order.stockReleasedAt) {
        stockReleasedAt = now;
        for (const item of order.items) {
          if (item.variantId && item.reservedQty > 0) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.reservedQty } },
            });
          }
        }
      }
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
        confirmedAt: toStatus === "CONFIRMED" ? now : order.confirmedAt,
        shippedAt: toStatus === "SHIPPED" ? now : order.shippedAt,
        deliveredAt: toStatus === "DELIVERED" ? now : order.deliveredAt,
        cancelledAt: toStatus === "CANCELLED" ? now : order.cancelledAt,
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus,
        toStatus,
        note,
        actor: admin.name,
        adminId: admin.id,
      },
    });

    return { ok: true };
  });
}
