import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";

export async function GET() {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const items = await prisma.wishlist.findMany({
    where: { customerId: customer.id },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        include: {
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
          shop: { select: { shopName: true, slug: true } },
        },
      },
    },
  });

  return NextResponse.json({ items });
}

const toggleSchema = z.object({ productId: z.string().min(1) });

export async function POST(request: Request) {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Please log in to use wishlist" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
  }

  const existing = await prisma.wishlist.findUnique({
    where: {
      customerId_productId: {
        customerId: customer.id,
        productId: parsed.data.productId,
      },
    },
  });

  if (existing) {
    await prisma.wishlist.delete({ where: { id: existing.id } });
    return NextResponse.json({ wishlisted: false });
  }

  await prisma.wishlist.create({
    data: { customerId: customer.id, productId: parsed.data.productId },
  });
  return NextResponse.json({ wishlisted: true }, { status: 201 });
}
