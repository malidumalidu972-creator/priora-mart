import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";

const addCartSchema = z.object({
  productId: z.string().min(1),
  selectedSize: z.string().trim().min(1).default("Standard"),
  selectedColor: z.string().trim().min(1).default("Default"),
  quantity: z.number().int().min(1).max(99).default(1),
});

export async function GET() {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ items: [], subtotal: 0 });
  }

  const cart = await prisma.shoppingCart.findUnique({
    where: { customerId: customer.id },
    include: {
      items: {
        orderBy: { createdAt: "desc" },
        include: {
          product: {
            include: {
              images: { orderBy: { sortOrder: "asc" }, take: 1 },
              shop: { select: { id: true, shopName: true, slug: true } },
              seller: { select: { accountStatus: true } },
            },
          },
          variant: true,
        },
      },
    },
  });

  if (!cart) {
    return NextResponse.json({ items: [], subtotal: 0 });
  }

  const items = cart.items
    .filter((item) => item.product.isActive && item.product.seller.accountStatus === "ACTIVE")
    .map((item) => {
      const unitPrice = Number(
        item.variant?.priceOverride ?? item.product.discountedPrice
      );
      const maxStock = item.variant ? item.variant.stock : item.product.totalStock;
      return {
        id: item.id,
        productId: item.productId,
        productSlug: item.product.slug,
        productName: item.product.name,
        productImage: item.product.images[0]?.imageUrl || "",
        sellerId: item.sellerId,
        shopName: item.product.shop.shopName,
        shopSlug: item.product.shop.slug,
        selectedSize: item.selectedSize,
        selectedColor: item.selectedColor,
        quantity: item.quantity,
        unitPrice,
        lineTotal: unitPrice * item.quantity,
        maxStock,
      };
    });

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  return NextResponse.json({ items, subtotal });
}

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    if (!customer) {
      return NextResponse.json(
        { error: "Please log in to add items to your cart" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = addCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid cart item" },
        { status: 400 }
      );
    }

    const { productId, selectedSize, selectedColor, quantity } = parsed.data;

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        variants: { where: { isActive: true } },
        seller: { select: { accountStatus: true, approvalStatus: true } },
      },
    });

    if (
      !product ||
      !product.isActive ||
      product.seller.accountStatus !== "ACTIVE" ||
      product.seller.approvalStatus !== "APPROVED"
    ) {
      return NextResponse.json({ error: "Product is unavailable" }, { status: 404 });
    }

    const matchingVariant = product.variants.find(
      (v) =>
        v.size.toLowerCase() === selectedSize.toLowerCase() &&
        v.color.toLowerCase() === selectedColor.toLowerCase()
    );

    const availableStock = matchingVariant ? matchingVariant.stock : product.totalStock;
    if (availableStock < quantity) {
      return NextResponse.json(
        { error: `Only ${availableStock} units available in stock` },
        { status: 400 }
      );
    }

    const cart = await prisma.shoppingCart.upsert({
      where: { customerId: customer.id },
      update: {},
      create: { customerId: customer.id },
    });

    const existing = await prisma.cartItem.findUnique({
      where: {
        cartId_productId_selectedSize_selectedColor: {
          cartId: cart.id,
          productId,
          selectedSize,
          selectedColor,
        },
      },
    });

    if (existing) {
      const nextQty = existing.quantity + quantity;
      if (nextQty > availableStock) {
        return NextResponse.json(
          { error: `Cannot exceed available stock (${availableStock})` },
          { status: 400 }
        );
      }
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQty, variantId: matchingVariant?.id ?? existing.variantId },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          variantId: matchingVariant?.id ?? null,
          sellerId: product.sellerId,
          selectedSize,
          selectedColor,
          quantity,
        },
      });
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error("Cart POST error:", err);
    return NextResponse.json({ error: "Failed to add to cart" }, { status: 500 });
  }
}
