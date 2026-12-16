import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { where: { isActive: true } },
        category: { select: { id: true, name: true, slug: true } },
        subcategory: { select: { id: true, name: true, slug: true } },
        shop: {
          select: {
            id: true,
            shopName: true,
            slug: true,
            logoUrl: true,
            ratingAvg: true,
            ratingCount: true,
          },
        },
        seller: { select: { accountStatus: true, approvalStatus: true, district: true } },
        reviews: {
          orderBy: { createdAt: "desc" },
          include: {
            customer: { select: { fullName: true } },
          },
        },
      },
    });

    if (
      !product ||
      !product.isActive ||
      product.seller.accountStatus !== "ACTIVE" ||
      product.seller.approvalStatus !== "APPROVED"
    ) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    let eligibleOrderItemId: string | null = null;
    const customer = await requireCustomer();
    if (customer) {
      const purchasedItem = await prisma.sellerOrderItem.findFirst({
        where: {
          productId: product.id,
          sellerOrder: {
            order: { customerId: customer.id },
            status: { not: "CANCELLED" },
          },
          review: null,
        },
        select: { id: true },
      });
      eligibleOrderItemId = purchasedItem?.id ?? null;
    }

    return NextResponse.json({
      product,
      canReview: Boolean(eligibleOrderItemId),
      eligibleOrderItemId,
    });
  } catch (err) {
    console.error("Product detail error:", err);
    return NextResponse.json({ error: "Failed to load product" }, { status: 500 });
  }
}
