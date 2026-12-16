import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      customer: { select: { fullName: true, phone: true } },
      sellerOrders: {
        include: {
          shop: { select: { shopName: true } },
          items: true,
        },
      },
      payments: true,
    },
  });

  return NextResponse.json({ orders });
}

const orderPatchSchema = z.object({
  orderId: z.string().min(1),
  paymentStatus: z.enum(["PENDING", "PAID", "FAILED", "REFUNDED"]),
});

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = orderPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.order.update({
      where: { id: parsed.data.orderId },
      data: { paymentStatus: parsed.data.paymentStatus },
    }),
    prisma.payment.updateMany({
      where: { orderId: parsed.data.orderId },
      data: {
        status: parsed.data.paymentStatus,
        ...(parsed.data.paymentStatus === "PAID" ? { paidAt: new Date() } : {}),
      },
    }),
  ]);

  await prisma.adminActivityLog.create({
    data: {
      adminId: admin.id,
      action: "ORDER_PAYMENT_UPDATE",
      targetType: "Order",
      targetId: parsed.data.orderId,
      details: { paymentStatus: parsed.data.paymentStatus },
    },
  });

  return NextResponse.json({ ok: true });
}
