import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const subcategory = searchParams.get("subcategory")?.trim() || "";
    const shop = searchParams.get("shop")?.trim() || "";
    const brand = searchParams.get("brand")?.trim() || "";
    const color = searchParams.get("color")?.trim() || "";
    const size = searchParams.get("size")?.trim() || "";
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const minRating = searchParams.get("minRating");
    const minDiscount = searchParams.get("minDiscount");
    const inStock = searchParams.get("inStock") === "true";
    const flash = searchParams.get("flash") === "true";
    const bestSeller = searchParams.get("bestSeller") === "true";
    const specialDiscount = searchParams.get("specialDiscount") === "true";
    const featured = searchParams.get("featured") === "true";
    const sort = searchParams.get("sort") || "newest";
    const page = Math.max(1, Number(searchParams.get("page") || "1"));
    const limit = Math.min(48, Math.max(1, Number(searchParams.get("limit") || "24")));

    const where: Prisma.ProductWhereInput = {
      isActive: true,
      seller: {
        approvalStatus: "APPROVED",
        accountStatus: "ACTIVE",
      },
    };

    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
        { category: { name: { contains: q, mode: "insensitive" } } },
        { subcategory: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    if (category) {
      where.category = { slug: category };
    }
    if (subcategory) {
      where.subcategory = { slug: subcategory };
    }
    if (shop) {
      where.shop = { slug: shop };
    }
    if (brand) {
      where.brand = { equals: brand, mode: "insensitive" };
    }
    if (minPrice || maxPrice) {
      where.discountedPrice = {};
      if (minPrice && !Number.isNaN(Number(minPrice))) {
        where.discountedPrice.gte = Number(minPrice);
      }
      if (maxPrice && !Number.isNaN(Number(maxPrice))) {
        where.discountedPrice.lte = Number(maxPrice);
      }
    }
    if (minRating && !Number.isNaN(Number(minRating))) {
      where.ratingAvg = { gte: Number(minRating) };
    }
    if (minDiscount && !Number.isNaN(Number(minDiscount))) {
      where.discountPercent = { gte: Number(minDiscount) };
    }
    if (inStock) {
      where.totalStock = { gt: 0 };
    }
    if (flash) where.isFlashDeal = true;
    if (bestSeller) where.isBestSeller = true;
    if (specialDiscount) where.isSpecialDiscount = true;
    if (featured) where.isFeatured = true;

    if (color || size) {
      where.variants = {
        some: {
          isActive: true,
          stock: { gt: 0 },
          ...(color ? { color: { equals: color, mode: "insensitive" } } : {}),
          ...(size ? { size: { equals: size, mode: "insensitive" } } : {}),
        },
      };
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: "desc" };
    switch (sort) {
      case "price_asc":
        orderBy = { discountedPrice: "asc" };
        break;
      case "price_desc":
        orderBy = { discountedPrice: "desc" };
        break;
      case "best_selling":
        orderBy = { soldCount: "desc" };
        break;
      case "highest_rated":
        orderBy = { ratingAvg: "desc" };
        break;
      case "biggest_discount":
        orderBy = { discountPercent: "desc" };
        break;
      case "newest":
      default:
        orderBy = { createdAt: "desc" };
        break;
    }

    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          images: { orderBy: { sortOrder: "asc" }, take: 2 },
          category: { select: { id: true, name: true, slug: true } },
          shop: { select: { id: true, shopName: true, slug: true } },
          variants: { where: { isActive: true }, select: { size: true, color: true, stock: true } },
        },
      }),
    ]);

    return NextResponse.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("Products GET error:", err);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}
