import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payments = await prisma.subscriptionPayment.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      seller: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          approvalStatus: true,
          accountStatus: true,
          shop: { select: { shopName: true } },
        },
      },
      subscription: true,
      verifiedByAdmin: { select: { username: true } },
    },
  });

  return NextResponse.json({ payments });
}

const subActionSchema = z.object({
  paymentId: z.string().min(1),
  action: z.enum(["CONFIRM", "REJECT", "EXTEND", "HOLD", "REACTIVATE"]),
  days: z.number().int().min(1).max(365).optional().default(30),
  notes: z.string().trim().max(300).optional(),
});

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = subActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid subscription action" },
      { status: 400 }
    );
  }

  const { paymentId, action, days, notes } = parsed.data;
  const payment = await prisma.subscriptionPayment.findUnique({
    where: { id: paymentId },
    include: { subscription: true, seller: true },
  });

  if (!payment) {
    return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
  }

  const now = new Date();

  if (action === "CONFIRM" || action === "REACTIVATE") {
    const startDate = now;
    const baseExpiry =
      payment.subscription.expiryDate && payment.subscription.expiryDate > now
        ? payment.subscription.expiryDate
        : now;
    const expiryDate = new Date(baseExpiry.getTime() + days * 24 * 60 * 60 * 1000);

    await prisma.$transaction([
      prisma.subscriptionPayment.update({
        where: { id: paymentId },
        data: {
          paymentStatus: "PAID",
          verifiedByAdminId: admin.id,
          verifiedAt: now,
          ...(notes ? { notes } : {}),
        },
      }),
      prisma.subscription.update({
        where: { id: payment.subscriptionId },
        data: {
          status: "ACTIVE",
          approvalStatus: "APPROVED",
          startDate: payment.subscription.startDate || startDate,
          expiryDate,
        },
      }),
      prisma.seller.update({
        where: { id: payment.sellerId },
        data: {
          approvalStatus: "APPROVED",
          accountStatus: "ACTIVE",
          holdReason: null,
          approvedAt: payment.seller.approvedAt || now,
        },
      }),
      prisma.notification.create({
        data: {
          recipientType: "SELLER",
          recipientId: payment.sellerId,
          title: "Subscription Activated",
          message: `Your LKR 1,500 subscription has been verified and is active until ${expiryDate.toLocaleDateString()}.`,
          linkUrl: "/seller",
        },
      }),
    ]);
  } else if (action === "REJECT") {
    await prisma.$transaction([
      prisma.subscriptionPayment.update({
        where: { id: paymentId },
        data: {
          paymentStatus: "REJECTED",
          verifiedByAdminId: admin.id,
          verifiedAt: now,
          ...(notes ? { notes } : {}),
        },
      }),
      prisma.subscription.update({
        where: { id: payment.subscriptionId },
        data: {
          status: "REJECTED",
          approvalStatus: "REJECTED",
        },
      }),
    ]);
  } else if (action === "EXTEND") {
    const base =
      payment.subscription.expiryDate && payment.subscription.expiryDate > now
        ? payment.subscription.expiryDate
        : now;
    const newExpiry = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
    await prisma.$transaction([
      prisma.subscription.update({
        where: { id: payment.subscriptionId },
        data: { status: "ACTIVE", expiryDate: newExpiry },
      }),
      prisma.seller.update({
        where: { id: payment.sellerId },
        data: { accountStatus: "ACTIVE", holdReason: null },
      }),
    ]);
  } else if (action === "HOLD") {
    await prisma.$transaction([
      prisma.subscription.update({
        where: { id: payment.subscriptionId },
        data: { status: "ON_HOLD" },
      }),
      prisma.seller.update({
        where: { id: payment.sellerId },
        data: {
          accountStatus: "ON_HOLD",
          holdReason: notes || "Subscription placed on hold by Admin",
        },
      }),
    ]);
  }

  await prisma.adminActivityLog.create({
    data: {
      adminId: admin.id,
      action: `SUBSCRIPTION_${action}`,
      targetType: "SubscriptionPayment",
      targetId: paymentId,
      details: { sellerId: payment.sellerId, days, notes: notes || null },
    },
  });

  return NextResponse.json({ ok: true });
}
