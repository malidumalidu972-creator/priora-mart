import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";
import { SRI_LANKA_DISTRICTS } from "@/lib/constants";
import { isValidSriLankaPhone, normalizeSriLankaPhone } from "@/lib/format";

const checkoutSchema = z
  .object({
    deliveryName: z.string().trim().min(2, "Recipient name is required"),
    deliveryPhone: z.string().trim().min(9, "Phone number is required"),
    deliveryAddressLine1: z.string().trim().min(3, "Address Line 1 is required"),
    deliveryAddressLine2: z.string().trim().optional().default(""),
    deliveryDistrict: z.enum(SRI_LANKA_DISTRICTS),
    paymentMethod: z.enum(["COD", "BANK_TRANSFER", "CARD"]),
    paymentReference: z.string().trim().max(120).optional().default(""),
    proofImageUrl: z.string().trim().optional().default(""),
    discountCode: z.string().trim().optional().default(""),
    notes: z.string().trim().max(500).optional().default(""),
    buyNow: z
      .object({
        productId: z.string().min(1),
        selectedSize: z.string().default("Standard"),
        selectedColor: z.string().default("Default"),
        quantity: z.number().int().min(1).max(99),
      })
      .optional(),
  })
  .refine((d) => isValidSriLankaPhone(d.deliveryPhone), {
    message: "Enter a valid Sri Lankan phone number",
    path: ["deliveryPhone"],
  });

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    if (!customer) {
      return NextResponse.json({ error: "Please log in to place an order" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout details" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.paymentMethod === "CARD") {
      const payhereEnabled = Boolean(
        process.env.PAYHERE_MERCHANT_ID && process.env.PAYHERE_MERCHANT_SECRET
      );
      if (!payhereEnabled) {
        return NextResponse.json(
          {
            error:
              "Online Card Payment is not configured yet. Please use Cash on Delivery or Bank Transfer.",
          },
          { status: 400 }
        );
      }
    }

    const deliveryPhone = normalizeSriLankaPhone(data.deliveryPhone);

    const result = await prisma.$transaction(async (tx) => {
      interface ResolvedLine {
        productId: string;
        variantId: string | null;
        sellerId: string;
        shopId: string;
        productName: string;
        productImage: string;
        selectedSize: string;
        selectedColor: string;
        unitPrice: number;
        quantity: number;
        lineTotal: number;
      }

      const lines: ResolvedLine[] = [];

      if (data.buyNow) {
        const product = await tx.product.findUnique({
          where: { id: data.buyNow.productId },
          include: {
            images: { orderBy: { sortOrder: "asc" }, take: 1 },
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
          throw new Error("Selected product is currently unavailable");
        }

        const variant = product.variants.find(
          (v) =>
            v.size.toLowerCase() === data.buyNow!.selectedSize.toLowerCase() &&
            v.color.toLowerCase() === data.buyNow!.selectedColor.toLowerCase()
        );
        const stock = variant ? variant.stock : product.totalStock;
        if (stock < data.buyNow.quantity) {
          throw new Error(`Insufficient stock for ${product.name}`);
        }

        const unitPrice = Number(variant?.priceOverride ?? product.discountedPrice);
        lines.push({
          productId: product.id,
          variantId: variant?.id ?? null,
          sellerId: product.sellerId,
          shopId: product.shopId,
          productName: product.name,
          productImage: product.images[0]?.imageUrl || "",
          selectedSize: data.buyNow.selectedSize,
          selectedColor: data.buyNow.selectedColor,
          unitPrice,
          quantity: data.buyNow.quantity,
          lineTotal: unitPrice * data.buyNow.quantity,
        });
      } else {
        const cart = await tx.shoppingCart.findUnique({
          where: { customerId: customer.id },
          include: {
            items: {
              include: {
                product: {
                  include: {
                    images: { orderBy: { sortOrder: "asc" }, take: 1 },
                    seller: { select: { accountStatus: true, approvalStatus: true } },
                  },
                },
                variant: true,
              },
            },
          },
        });

        if (!cart || cart.items.length === 0) {
          throw new Error("Your cart is empty");
        }

        for (const item of cart.items) {
          if (
            !item.product.isActive ||
            item.product.seller.accountStatus !== "ACTIVE" ||
            item.product.seller.approvalStatus !== "APPROVED"
          ) {
            throw new Error(`Product "${item.product.name}" is no longer available`);
          }
          const stock = item.variant ? item.variant.stock : item.product.totalStock;
          if (stock < item.quantity) {
            throw new Error(`Insufficient stock for "${item.product.name}"`);
          }
          const unitPrice = Number(
            item.variant?.priceOverride ?? item.product.discountedPrice
          );
          lines.push({
            productId: item.productId,
            variantId: item.variantId,
            sellerId: item.sellerId,
            shopId: item.product.shopId,
            productName: item.product.name,
            productImage: item.product.images[0]?.imageUrl || "",
            selectedSize: item.selectedSize,
            selectedColor: item.selectedColor,
            unitPrice,
            quantity: item.quantity,
            lineTotal: unitPrice * item.quantity,
          });
        }
      }

      const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
      let discountAmount = 0;

      if (data.discountCode) {
        const now = new Date();
        const discount = await tx.discount.findUnique({
          where: { code: data.discountCode.toUpperCase() },
        });
        if (
          discount &&
          discount.isActive &&
          discount.startsAt <= now &&
          (!discount.endsAt || discount.endsAt >= now) &&
          (!discount.minOrderAmount || subtotal >= Number(discount.minOrderAmount))
        ) {
          if (discount.discountType === "PERCENTAGE") {
            discountAmount = Math.round((subtotal * Number(discount.value)) / 100);
          } else {
            discountAmount = Math.min(subtotal, Number(discount.value));
          }
        }
      }

      const totalAmount = Math.max(0, subtotal - discountAmount);
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const rand = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `PMM-${stamp}-${rand}`;

      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId: customer.id,
          deliveryName: data.deliveryName,
          deliveryPhone,
          deliveryAddressLine1: data.deliveryAddressLine1,
          deliveryAddressLine2: data.deliveryAddressLine2 || "",
          deliveryDistrict: data.deliveryDistrict,
          paymentMethod: data.paymentMethod,
          paymentStatus: "PENDING",
          subtotal,
          discountAmount,
          totalAmount,
          notes: data.notes || "",
        },
      });

      await tx.payment.create({
        data: {
          orderId: order.id,
          amount: totalAmount,
          method: data.paymentMethod,
          status: "PENDING",
          reference: data.paymentReference || "",
          proofImageUrl: data.proofImageUrl || "",
        },
      });

      // Group lines by sellerId to create isolated SellerOrder records
      const bySeller = new Map<string, ResolvedLine[]>();
      for (const line of lines) {
        const arr = bySeller.get(line.sellerId) || [];
        arr.push(line);
        bySeller.set(line.sellerId, arr);
      }

      let sellerIndex = 1;
      for (const [sellerId, sellerLines] of bySeller.entries()) {
        const sellerSubtotal = sellerLines.reduce((s, l) => s + l.lineTotal, 0);
        const sellerRatio = subtotal > 0 ? sellerSubtotal / subtotal : 0;
        const sellerDiscount = Math.round(discountAmount * sellerRatio);
        const sellerTotal = Math.max(0, sellerSubtotal - sellerDiscount);

        const sellerOrder = await tx.sellerOrder.create({
          data: {
            orderId: order.id,
            sellerId,
            shopId: sellerLines[0].shopId,
            sellerOrderNumber: `${orderNumber}-S${sellerIndex++}`,
            status: "NEW_ORDER",
            subtotal: sellerSubtotal,
            totalAmount: sellerTotal,
            items: {
              create: sellerLines.map((l) => ({
                productId: l.productId,
                variantId: l.variantId,
                productName: l.productName,
                productImage: l.productImage,
                selectedSize: l.selectedSize,
                selectedColor: l.selectedColor,
                unitPrice: l.unitPrice,
                quantity: l.quantity,
                lineTotal: l.lineTotal,
              })),
            },
          },
        });

        await tx.notification.create({
          data: {
            recipientType: "SELLER",
            recipientId: sellerId,
            title: "New Order Received",
            message: `Order ${sellerOrder.sellerOrderNumber} for LKR ${sellerTotal.toLocaleString()}`,
            linkUrl: "/seller/orders",
          },
        });
      }

      // Decrement stock and increment soldCount
      for (const line of lines) {
        if (line.variantId) {
          await tx.productVariant.update({
            where: { id: line.variantId },
            data: { stock: { decrement: line.quantity } },
          });
        }
        await tx.product.update({
          where: { id: line.productId },
          data: {
            totalStock: { decrement: line.quantity },
            soldCount: { increment: line.quantity },
          },
        });
      }

      if (!data.buyNow) {
        const cart = await tx.shoppingCart.findUnique({
          where: { customerId: customer.id },
          select: { id: true },
        });
        if (cart) {
          await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        }
      }

      return order;
    });

    return NextResponse.json(
      {
        order: {
          id: result.id,
          orderNumber: result.orderNumber,
          totalAmount: Number(result.totalAmount),
          paymentMethod: result.paymentMethod,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
