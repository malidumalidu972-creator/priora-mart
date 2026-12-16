import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null });
  }

  if (session.role === "CUSTOMER") {
    const customer = await prisma.customer.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        fullName: true,
        phone: true,
        district: true,
        isBlocked: true,
      },
    });
    if (!customer || customer.isBlocked) {
      return NextResponse.json({ user: null });
    }
    return NextResponse.json({ user: { ...customer, role: "CUSTOMER" } });
  }

  if (session.role === "SELLER") {
    const seller = await prisma.seller.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        fullName: true,
        phone: true,
        accountStatus: true,
        approvalStatus: true,
        shop: { select: { shopName: true, slug: true } },
      },
    });
    if (!seller) return NextResponse.json({ user: null });
    return NextResponse.json({ user: { ...seller, role: "SELLER" } });
  }

  if (session.role === "ADMIN") {
    const admin = await prisma.admin.findUnique({
      where: { id: session.userId },
      select: { id: true, username: true, fullName: true, isActive: true },
    });
    if (!admin || !admin.isActive) return NextResponse.json({ user: null });
    return NextResponse.json({ user: { ...admin, role: "ADMIN" } });
  }

  return NextResponse.json({ user: null });
}
