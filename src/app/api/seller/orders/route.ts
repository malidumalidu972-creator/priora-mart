import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/session";

export async function GET() {
  const seller = await requireSeller();
  if (!seller) {
    return NextResponse.json(
      { error: "Unauthorized or seller account is on hold" },
      { status: 403 }
    );
  }

  const orders = await prisma.sellerOrder.findMany({
    where: { sellerId: seller.id },
    orderBy: { createdAt: "desc" },
    include: {
      order: {
        select: {
          orderNumber: true,
          deliveryName: true,
          deliveryPhone: true,
          deliveryAddressLine1: true,
          deliveryAddressLine2: true,
          deliveryDistrict: true,
          paymentMethod: true,
          paymentStatus: true,
          createdAt: true,
        },
      },
      items: true,
    },
  });

  return NextResponse.json({ orders });
}
