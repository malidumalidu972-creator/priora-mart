import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      category: { select: { name: true } },
      shop: { select: { shopName: true } },
      seller: { select: { phone: true, accountStatus: true } },
    },
  });

  return NextResponse.json({ products });
}

const patchProductSchema = z.object({
  productId: z.string().min(1),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isFlashDeal: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  isSpecialDiscount: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = patchProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product update" }, { status: 400 });
  }

  const { productId, ...fields } = parsed.data;
  const updated = await prisma.product.update({
    where: { id: productId },
    data: fields,
  });

  await prisma.adminActivityLog.create({
    data: {
      adminId: admin.id,
      action: "PRODUCT_ADMIN_UPDATE",
      targetType: "Product",
      targetId: productId,
      details: fields,
    },
  });

  return NextResponse.json({ product: updated });
}

export async function DELETE(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("id");
  if (!productId) {
    return NextResponse.json({ error: "Product ID required" }, { status: 400 });
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { _count: { select: { orderItems: true } } },
  });
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  if (product._count.orderItems > 0) {
    await prisma.product.update({
      where: { id: productId },
      data: { isActive: false },
    });
  } else {
    await prisma.product.delete({ where: { id: productId } });
  }

  await prisma.adminActivityLog.create({
    data: {
      adminId: admin.id,
      action: "PRODUCT_REMOVE",
      targetType: "Product",
      targetId: productId,
    },
  });

  return NextResponse.json({ ok: true });
}
