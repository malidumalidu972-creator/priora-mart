import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isActive: true } },
      category: { select: { name: true, slug: true } },
      subcategory: { select: { name: true, slug: true } },
      shop: {
        select: {
          id: true,
          shopName: true,
          slug: true,
          ratingAvg: true,
          ratingCount: true,
        },
      },
      seller: { select: { accountStatus: true, approvalStatus: true, district: true } },
      reviews: {
        orderBy: { createdAt: "desc" },
        include: { customer: { select: { fullName: true } } },
      },
    },
  });

  if (
    !product ||
    !product.isActive ||
    product.seller.accountStatus !== "ACTIVE" ||
    product.seller.approvalStatus !== "APPROVED"
  ) {
    notFound();
  }

  let eligibleOrderItemId: string | null = null;
  const customer = await requireCustomer();
  if (customer) {
    const purchased = await prisma.sellerOrderItem.findFirst({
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
    eligibleOrderItemId = purchased?.id ?? null;
  }

  const serialized = {
    ...product,
    originalPrice: Number(product.originalPrice),
    discountedPrice: Number(product.discountedPrice),
    variants: product.variants.map((v) => ({
      ...v,
      priceOverride: v.priceOverride ? Number(v.priceOverride) : null,
    })),
    reviews: product.reviews.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <ProductDetailClient
          product={serialized}
          canReview={Boolean(eligibleOrderItemId)}
          eligibleOrderItemId={eligibleOrderItemId}
        />
      </main>
      <Footer />
    </div>
  );
}
