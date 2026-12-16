import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";

export async function GET() {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const orders = await prisma.order.findMany({
    where: { customerId: customer.id },
    orderBy: { createdAt: "desc" },
    include: {
      sellerOrders: {
        include: {
          shop: { select: { shopName: true, slug: true } },
          items: {
            include: {
              product: { select: { slug: true } },
              review: { select: { id: true, rating: true } },
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ orders });
}
