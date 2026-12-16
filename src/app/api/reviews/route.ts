import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";

const reviewSchema = z.object({
  productId: z.string().min(1),
  sellerOrderItemId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3, "Please write a short review").max(1500),
  photoUrls: z.array(z.string()).max(4).optional().default([]),
});

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    if (!customer) {
      return NextResponse.json({ error: "Please log in as a customer" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review" },
        { status: 400 }
      );
    }

    const { productId, sellerOrderItemId, rating, comment, photoUrls } = parsed.data;

    // Verify this customer actually purchased this item and hasn't reviewed it
    const orderItem = await prisma.sellerOrderItem.findFirst({
      where: {
        id: sellerOrderItemId,
        productId,
        sellerOrder: {
          order: { customerId: customer.id },
          status: { not: "CANCELLED" },
        },
        review: null,
      },
      include: {
        product: { select: { shopId: true } },
      },
    });

    if (!orderItem) {
      return NextResponse.json(
        { error: "Only verified purchasers who have not reviewed this item can submit a review." },
        { status: 403 }
      );
    }

    const review = await prisma.review.create({
      data: {
        productId,
        customerId: customer.id,
        sellerOrderItemId,
        rating,
        comment,
        photoUrls,
        isVerifiedPurchase: true,
      },
    });

    // Update product rating aggregates
    const productStats = await prisma.review.aggregate({
      where: { productId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.update({
      where: { id: productId },
      data: {
        ratingAvg: Number((productStats._avg.rating || 0).toFixed(2)),
        ratingCount: productStats._count.rating,
      },
    });

    // Update shop rating aggregates
    const shopStats = await prisma.review.aggregate({
      where: { product: { shopId: orderItem.product.shopId } },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.sellerShop.update({
      where: { id: orderItem.product.shopId },
      data: {
        ratingAvg: Number((shopStats._avg.rating || 0).toFixed(2)),
        ratingCount: shopStats._count.rating,
      },
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    console.error("Review POST error:", err);
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
  }
}
