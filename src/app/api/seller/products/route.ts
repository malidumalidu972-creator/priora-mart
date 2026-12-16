import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/session";
import { slugify } from "@/lib/format";

const variantSchema = z.object({
  size: z.string().trim().min(1).default("Standard"),
  color: z.string().trim().min(1).default("Default"),
  colorHex: z.string().trim().default("#111827"),
  sku: z.string().trim().optional().default(""),
  stock: z.number().int().min(0),
  priceOverride: z.number().positive().nullable().optional(),
});

const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(180),
  description: z.string().trim().min(10, "Description must be at least 10 characters"),
  brand: z.string().trim().max(80).optional().default(""),
  categoryId: z.string().min(1, "Category is required"),
  subcategoryId: z.string().nullable().optional(),
  originalPrice: z.number().positive("Original price must be greater than 0"),
  discountedPrice: z.number().positive("Discounted price must be greater than 0"),
  imageUrls: z.array(z.string().min(1)).min(1, "At least one product image is required"),
  variants: z.array(variantSchema).min(1, "At least one variant/stock entry is required"),
  isActive: z.boolean().optional().default(true),
});

export async function GET() {
  const seller = await requireSeller();
  if (!seller) {
    return NextResponse.json(
      { error: "Unauthorized or seller account is on hold" },
      { status: 403 }
    );
  }

  const products = await prisma.product.findMany({
    where: { sellerId: seller.id },
    orderBy: { createdAt: "desc" },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: true,
      category: { select: { id: true, name: true } },
      subcategory: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  const seller = await requireSeller();
  if (!seller || !seller.shop) {
    return NextResponse.json(
      { error: "Unauthorized or seller account is on hold" },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product data" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (d.discountedPrice > d.originalPrice) {
    return NextResponse.json(
      { error: "Discounted price cannot exceed original price" },
      { status: 400 }
    );
  }

  const discountPercent =
    d.originalPrice > 0
      ? Math.round(((d.originalPrice - d.discountedPrice) / d.originalPrice) * 100)
      : 0;
  const totalStock = d.variants.reduce((sum, v) => sum + v.stock, 0);

  const baseSlug = slugify(d.name) || "product";
  const slug = `${baseSlug}-${Date.now().toString(36)}`;

  const product = await prisma.product.create({
    data: {
      sellerId: seller.id,
      shopId: seller.shop.id,
      categoryId: d.categoryId,
      subcategoryId: d.subcategoryId || null,
      name: d.name,
      slug,
      description: d.description,
      brand: d.brand || "",
      originalPrice: d.originalPrice,
      discountedPrice: d.discountedPrice,
      discountPercent,
      totalStock,
      isActive: d.isActive,
      images: {
        create: d.imageUrls.map((url, idx) => ({
          imageUrl: url,
          sortOrder: idx,
          isPrimary: idx === 0,
        })),
      },
      variants: {
        create: d.variants.map((v) => ({
          size: v.size,
          color: v.color,
          colorHex: v.colorHex,
          sku: v.sku || "",
          stock: v.stock,
          priceOverride: v.priceOverride ?? null,
        })),
      },
    },
    include: { images: true, variants: true },
  });

  return NextResponse.json({ product }, { status: 201 });
}
