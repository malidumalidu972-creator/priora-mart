import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { normalizeSriLankaPhone } from "@/lib/format";

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const phoneQuery = searchParams.get("phone")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";

  const normalizedPhone = phoneQuery ? normalizeSriLankaPhone(phoneQuery) : "";

  const sellers = await prisma.seller.findMany({
    where: {
      ...(phoneQuery
        ? {
            OR: [
              { phone: { contains: phoneQuery } },
              ...(normalizedPhone ? [{ phone: { contains: normalizedPhone } }] : []),
              { fullName: { contains: phoneQuery, mode: "insensitive" } },
              { shop: { shopName: { contains: phoneQuery, mode: "insensitive" } } },
            ],
          }
        : {}),
      ...(status ? { accountStatus: status as never } : {}),
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      fullName: true,
      phone: true,
      address: true,
      district: true,
      approvalStatus: true,
      accountStatus: true,
      holdReason: true,
      approvedAt: true,
      createdAt: true,
      shop: true,
      subscriptions: { orderBy: { createdAt: "desc" }, take: 3 },
      subscriptionPayments: { orderBy: { createdAt: "desc" }, take: 5 },
      _count: { select: { products: true, sellerOrders: true } },
    },
  });

  return NextResponse.json({ sellers });
}

const sellerActionSchema = z.object({
  sellerId: z.string().min(1),
  action: z.enum([
    "APPROVE",
    "REJECT",
    "HOLD",
    "REACTIVATE",
    "BLOCK",
    "TOGGLE_FEATURED_SHOP",
  ]),
  reason: z.string().trim().max(300).optional(),
});

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = sellerActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid seller action" }, { status: 400 });
  }

  const { sellerId, action, reason } = parsed.data;
  const seller = await prisma.seller.findUnique({
    where: { id: sellerId },
    include: {
      shop: true,
      subscriptionPayments: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!seller) {
    return NextResponse.json({ error: "Seller not found" }, { status: 404 });
  }

  if (action === "APPROVE") {
    const hasPaidPayment = seller.subscriptionPayments.some(
      (p) => p.paymentStatus === "PAID"
    );
    if (!hasPaidPayment) {
      return NextResponse.json(
        {
          error:
            "Cannot approve seller before confirming their LKR 1,500 subscription payment in Subscription Payments.",
        },
        { status: 400 }
      );
    }

    await prisma.seller.update({
      where: { id: sellerId },
      data: {
        approvalStatus: "APPROVED",
        accountStatus: "ACTIVE",
        holdReason: null,
        approvedAt: new Date(),
      },
    });
  } else if (action === "REJECT") {
    await prisma.seller.update({
      where: { id: sellerId },
      data: {
        approvalStatus: "REJECTED",
        accountStatus: "REJECTED",
        holdReason: reason || "Application rejected by Admin",
      },
    });
  } else if (action === "HOLD") {
    await prisma.seller.update({
      where: { id: sellerId },
      data: {
        accountStatus: "ON_HOLD",
        holdReason: reason || "Account placed on hold by Admin",
      },
    });
  } else if (action === "REACTIVATE") {
    await prisma.seller.update({
      where: { id: sellerId },
      data: {
        approvalStatus: "APPROVED",
        accountStatus: "ACTIVE",
        holdReason: null,
      },
    });
  } else if (action === "BLOCK") {
    await prisma.seller.update({
      where: { id: sellerId },
      data: {
        accountStatus: "BLOCKED",
        holdReason: reason || "Blocked by Admin",
      },
    });
  } else if (action === "TOGGLE_FEATURED_SHOP" && seller.shop) {
    await prisma.sellerShop.update({
      where: { id: seller.shop.id },
      data: { isFeatured: !seller.shop.isFeatured },
    });
  }

  await prisma.adminActivityLog.create({
    data: {
      adminId: admin.id,
      action: `SELLER_${action}`,
      targetType: "Seller",
      targetId: sellerId,
      details: { reason: reason || null },
    },
  });

  return NextResponse.json({ ok: true });
}
