import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/session";

export async function GET() {
  const seller = await requireSeller({ allowOnHold: true });
  if (!seller) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // If seller is ON_HOLD, return minimal hold status without dashboard metrics/actions
  if (seller.accountStatus !== "ACTIVE") {
    return NextResponse.json({
      onHold: true,
      accountStatus: seller.accountStatus,
      holdReason: seller.holdReason,
      shopName: seller.shop?.shopName || "",
      subscription: seller.subscriptions[0] || null,
    });
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [products, sellerOrders] = await Promise.all([
    prisma.product.findMany({
      where: { sellerId: seller.id },
      select: {
        id: true,
        name: true,
        slug: true,
        totalStock: true,
        soldCount: true,
        discountedPrice: true,
        isActive: true,
      },
      orderBy: { soldCount: "desc" },
    }),
    prisma.sellerOrder.findMany({
      where: { sellerId: seller.id },
      select: {
        id: true,
        sellerOrderNumber: true,
        status: true,
        totalAmount: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const activeOrders = sellerOrders.filter((o) => o.status !== "CANCELLED");
  const todayOrders = activeOrders.filter((o) => o.createdAt >= startOfToday);
  const weekOrders = activeOrders.filter((o) => o.createdAt >= startOfWeek);
  const monthOrders = activeOrders.filter((o) => o.createdAt >= startOfMonth);

  const sumRevenue = (list: typeof activeOrders) =>
    list.reduce((sum, o) => sum + Number(o.totalAmount), 0);

  const pendingOrders = sellerOrders.filter((o) =>
    ["NEW_ORDER", "CONFIRMED", "PROCESSING", "SHIPPED"].includes(o.status)
  ).length;
  const completedOrders = sellerOrders.filter((o) => o.status === "DELIVERED").length;
  const availableStock = products.reduce((sum, p) => sum + p.totalStock, 0);

  return NextResponse.json({
    onHold: false,
    shop: seller.shop,
    subscription: seller.subscriptions[0] || null,
    stats: {
      todaysSales: sumRevenue(todayOrders),
      todaysOrders: todayOrders.length,
      totalProducts: products.length,
      totalRevenue: sumRevenue(activeOrders),
      pendingOrders,
      completedOrders,
      availableStock,
    },
    reports: {
      dailySales: sumRevenue(todayOrders),
      weeklySales: sumRevenue(weekOrders),
      monthlySales: sumRevenue(monthOrders),
      bestSellingProducts: products.slice(0, 10),
      remainingStockProducts: products,
    },
  });
}
