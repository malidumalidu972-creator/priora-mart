import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { isValidSriLankaPhone, normalizeSriLankaPhone, slugify } from "@/lib/format";
import { SELLER_SUBSCRIPTION_FEE_LKR, SRI_LANKA_DISTRICTS } from "@/lib/constants";

const sellerRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    phone: z.string().trim().min(9, "Phone number is required"),
    address: z.string().trim().min(3, "Address is required").max(250),
    district: z.enum(SRI_LANKA_DISTRICTS),
    shopName: z.string().trim().min(2, "Shop name is required").max(100),
    logoUrl: z.string().trim().optional().default(""),
    description: z.string().trim().max(1000).optional().default(""),
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirmPassword: z.string(),
    paymentMethod: z.string().trim().optional().default("Bank Transfer"),
    referenceNumber: z.string().trim().max(120).optional().default(""),
    proofImageUrl: z.string().trim().optional().default(""),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((d) => isValidSriLankaPhone(d.phone), {
    message: "Enter a valid Sri Lankan phone number (e.g. 0771234567)",
    path: ["phone"],
  });

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = sellerRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const phone = normalizeSriLankaPhone(parsed.data.phone);
    const existing = await prisma.seller.findUnique({ where: { phone } });
    if (existing) {
      return NextResponse.json(
        { error: "A seller account with this phone number already exists" },
        { status: 409 }
      );
    }

    let baseSlug = slugify(parsed.data.shopName) || "seller-shop";
    const slugExists = await prisma.sellerShop.findUnique({
      where: { slug: baseSlug },
    });
    if (slugExists) {
      baseSlug = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const seller = await prisma.seller.create({
      data: {
        fullName: parsed.data.fullName,
        phone,
        address: parsed.data.address,
        district: parsed.data.district,
        passwordHash,
        approvalStatus: "PENDING",
        accountStatus: "PENDING",
        shop: {
          create: {
            shopName: parsed.data.shopName,
            slug: baseSlug,
            logoUrl: parsed.data.logoUrl || "",
            description: parsed.data.description || "",
          },
        },
        subscriptions: {
          create: {
            planAmount: SELLER_SUBSCRIPTION_FEE_LKR,
            status: "PENDING",
            approvalStatus: "PENDING",
          },
        },
      },
      include: {
        shop: true,
        subscriptions: true,
      },
    });

    const sub = seller.subscriptions[0];
    if (sub) {
      await prisma.subscriptionPayment.create({
        data: {
          sellerId: seller.id,
          subscriptionId: sub.id,
          amount: SELLER_SUBSCRIPTION_FEE_LKR,
          paymentMethod: parsed.data.paymentMethod || "Bank Transfer",
          referenceNumber: parsed.data.referenceNumber || "",
          proofImageUrl: parsed.data.proofImageUrl || "",
          paymentStatus: "PENDING",
          notes: "Initial registration subscription payment",
        },
      });
    }

    return NextResponse.json(
      {
        message:
          "Seller application submitted! Your account will be activated after Admin verifies your LKR 1,500 subscription payment and approves your shop.",
        seller: {
          id: seller.id,
          shopName: seller.shop?.shopName,
          approvalStatus: seller.approvalStatus,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Seller register error:", err);
    return NextResponse.json(
      { error: "Failed to submit seller registration" },
      { status: 500 }
    );
  }
}
