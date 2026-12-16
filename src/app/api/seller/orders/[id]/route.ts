import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/session";

const statusSchema = z.object({
  status: z.enum([
    "NEW_ORDER",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
  ]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const seller = await requireSeller();
  if (!seller) {
    return NextResponse.json(
      { error: "Unauthorized or seller account is on hold" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const existing = await prisma.sellerOrder.findFirst({
    where: { id, sellerId: seller.id },
    include: { order: { select: { customerId: true } } },
  });

  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
  }

  const updated = await prisma.sellerOrder.update({
    where: { id: existing.id },
    data: { status: parsed.data.status },
  });

  await prisma.notification.create({
    data: {
      recipientType: "CUSTOMER",
      recipientId: existing.order.customerId,
      title: "Order Status Updated",
      message: `Your order ${existing.sellerOrderNumber} is now ${parsed.data.status.replace("_", " ")}.`,
      linkUrl: "/account?tab=orders",
    },
  });

  return NextResponse.json({ order: updated });
}
