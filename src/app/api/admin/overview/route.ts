import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Sync any expired active subscriptions before computing stats
  const now = new Date();
  const expiredSubs = await prisma.subscription.findMany({
    where: { status: "ACTIVE", expiryDate: { lt: now } },
    select: { id: true, sellerId: true },
  });

  if (expiredSubs.length > 0) {
    await prisma.$transaction([
      prisma.subscription.updateMany({
        where: { id: { in: expiredSubs.map((s) => s.id) } },
        data: { status: "EXPIRED" },
      }),
      prisma.seller.updateMany({
        where: {
          id: { in: expiredSubs.map((s) => s.sellerId) },
          accountStatus: "ACTIVE",
        },
        data: {
          accountStatus: "ON_HOLD",
          holdReason: "Monthly subscription expired",
        },
      }),
    ]);
  }

  const [
    totalSellers,
    activeSellers,
    pendingSellers,
    expiredSellers,
    onHoldSellers,
    totalCustomers,
    totalProducts,
    totalOrders,
    paidSubsAgg,
    recentLogs,
  ] = await Promise.all([
    prisma.seller.count(),
    prisma.seller.count({ where: { accountStatus: "ACTIVE" } }),
    prisma.seller.count({ where: { approvalStatus: "PENDING" } }),
    prisma.subscription.count({ where: { status: "EXPIRED" } }),
    prisma.seller.count({ where: { accountStatus: "ON_HOLD" } }),
    prisma.customer.count(),
    prisma.product.count(),
    prisma.order.count(),
    prisma.subscriptionPayment.aggregate({
      where: { paymentStatus: "PAID" },
      _sum: { amount: true },
    }),
    prisma.adminActivityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { admin: { select: { username: true } } },
    }),
  ]);

  return NextResponse.json({
    stats: {
      totalSellers,
      activeSellers,
      pendingSellers,
      expiredSellers,
      onHoldSellers,
      totalCustomers,
      totalProducts,
      totalOrders,
      totalSubscriptionIncome: Number(paidSubsAgg._sum.amount || 0),
    },
    recentLogs,
  });
}
