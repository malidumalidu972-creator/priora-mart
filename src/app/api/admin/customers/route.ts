import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";

  const customers = await prisma.customer.findMany({
    where: q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
            { district: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      fullName: true,
      phone: true,
      addressLine1: true,
      addressLine2: true,
      district: true,
      isBlocked: true,
      createdAt: true,
      _count: { select: { orders: true, reviews: true } },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          orderNumber: true,
          totalAmount: true,
          paymentMethod: true,
          paymentStatus: true,
          createdAt: true,
        },
      },
    },
  });

  return NextResponse.json({ customers });
}

const customerPatchSchema = z.object({
  customerId: z.string().min(1),
  isBlocked: z.boolean(),
});

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = customerPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  await prisma.customer.update({
    where: { id: parsed.data.customerId },
    data: { isBlocked: parsed.data.isBlocked },
  });

  await prisma.adminActivityLog.create({
    data: {
      adminId: admin.id,
      action: parsed.data.isBlocked ? "CUSTOMER_BLOCK" : "CUSTOMER_REACTIVATE",
      targetType: "Customer",
      targetId: parsed.data.customerId,
    },
  });

  return NextResponse.json({ ok: true });
}
