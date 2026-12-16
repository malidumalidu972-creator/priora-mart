import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/session";

const variantSchema = z.object({
  size: z.string().trim().min(1),
  color: z.string().trim().min(1),
  colorHex: z.string().trim().default("#111827"),
  sku: z.string().trim().optional().default(""),
  stock: z.number().int().min(0),
  priceOverride: z.number().positive().nullable().optional(),
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().min(10).optional(),
  brand: z.string().trim().max(80).optional(),
  categoryId: z.string().min(1).optional(),
  subcategoryId: z.string().nullable().optional(),
  originalPrice: z.number().positive().optional(),
  discountedPrice: z.number().positive().optional(),
  isActive: z.boolean().optional(),
  imageUrls: z.array(z.string().min(1)).min(1).optional(),
  variants: z.array(variantSchema).min(1).optional(),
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
  const existing = await prisma.product.findFirst({
    where: { id, sellerId: seller.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const origPrice = d.originalPrice ?? Number(existing.originalPrice);
  const discPrice = d.discountedPrice ?? Number(existing.discountedPrice);
  if (discPrice > origPrice) {
    return NextResponse.json(
      { error: "Discounted price cannot exceed original price" },
      { status: 400 }
    );
  }
  const discountPercent =
    origPrice > 0 ? Math.round(((origPrice - discPrice) / origPrice) * 100) : 0;

  const updated = await prisma.$transaction(async (tx) => {
    let totalStock = existing.totalStock;
    if (d.variants) {
      totalStock = d.variants.reduce((sum, v) => sum + v.stock, 0);
      await tx.productVariant.deleteMany({ where: { productId: existing.id } });
      await tx.productVariant.createMany({
        data: d.variants.map((v) => ({
          productId: existing.id,
          size: v.size,
          color: v.color,
          colorHex: v.colorHex,
          sku: v.sku || "",
          stock: v.stock,
          priceOverride: v.priceOverride ?? null,
        })),
      });
    }

    if (d.imageUrls) {
      await tx.productImage.deleteMany({ where: { productId: existing.id } });
      await tx.productImage.createMany({
        data: d.imageUrls.map((url, idx) => ({
          productId: existing.id,
          imageUrl: url,
          sortOrder: idx,
          isPrimary: idx === 0,
        })),
      });
    }

    return tx.product.update({
      where: { id: existing.id },
      data: {
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.brand !== undefined ? { brand: d.brand } : {}),
        ...(d.categoryId !== undefined ? { categoryId: d.categoryId } : {}),
        ...(d.subcategoryId !== undefined ? { subcategoryId: d.subcategoryId } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        originalPrice: origPrice,
        discountedPrice: discPrice,
        discountPercent,
        totalStock,
      },
      include: { images: true, variants: true },
    });
  });

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _request: Request,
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
  const existing = await prisma.product.findFirst({
    where: { id, sellerId: seller.id },
    include: { _count: { select: { orderItems: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  // If product has historical orders, soft-deactivate to preserve order history; otherwise delete
  if (existing._count.orderItems > 0) {
    await prisma.product.update({
      where: { id: existing.id },
      data: { isActive: false },
    });
    return NextResponse.json({ ok: true, archived: true });
  }

  await prisma.product.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
