import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { setSessionCookie } from "@/lib/session";
import { isValidSriLankaPhone, normalizeSriLankaPhone } from "@/lib/format";
import { SRI_LANKA_DISTRICTS } from "@/lib/constants";

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    addressLine1: z.string().trim().min(3, "Address Line 1 is required").max(200),
    addressLine2: z.string().trim().max(200).optional().default(""),
    district: z.enum(SRI_LANKA_DISTRICTS, {
      errorMap: () => ({ message: "Please select a valid Sri Lankan district" }),
    }),
    phone: z.string().trim().min(9, "Valid Sri Lankan phone number is required"),
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => isValidSriLankaPhone(data.phone), {
    message: "Enter a valid Sri Lankan phone number (e.g. 0771234567)",
    path: ["phone"],
  });

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { fullName, addressLine1, addressLine2, district, password } = parsed.data;
    const phone = normalizeSriLankaPhone(parsed.data.phone);

    const existing = await prisma.customer.findUnique({ where: { phone } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this phone number already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const customer = await prisma.customer.create({
      data: {
        fullName,
        phone,
        addressLine1,
        addressLine2: addressLine2 || "",
        district,
        passwordHash,
        addresses: {
          create: {
            label: "Home",
            recipientName: fullName,
            phone,
            addressLine1,
            addressLine2: addressLine2 || "",
            district,
            isDefault: true,
          },
        },
        cart: {
          create: {},
        },
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        district: true,
      },
    });

    await setSessionCookie(customer.id, "CUSTOMER");

    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    console.error("Customer register error:", err);
    return NextResponse.json(
      { error: "Failed to register customer account" },
      { status: 500 }
    );
  }
}
