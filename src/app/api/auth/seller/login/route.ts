import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { setSessionCookie, syncSellerSubscriptionStatus } from "@/lib/session";
import { normalizeSriLankaPhone } from "@/lib/format";
import {
  checkRateLimit,
  clearFailedLogins,
  recordFailedLogin,
} from "@/lib/rate-limit";

const loginSchema = z.object({
  phone: z.string().trim().min(9, "Phone number is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const phone = normalizeSriLankaPhone(parsed.data.phone);
    const rateKey = `seller:${phone}`;

    const limit = await checkRateLimit(rateKey);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Try again in ${Math.ceil(
            (limit.retryAfterSeconds || 60) / 60
          )} minutes.`,
        },
        { status: 429 }
      );
    }

    const seller = await prisma.seller.findUnique({
      where: { phone },
      include: { shop: true },
    });

    if (!seller) {
      await recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid phone number or password" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(seller.passwordHash, parsed.data.password);
    if (!valid) {
      await recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid phone number or password" },
        { status: 401 }
      );
    }

    if (seller.approvalStatus === "PENDING") {
      return NextResponse.json(
        {
          error:
            "Your seller application is still pending Admin approval and subscription payment verification.",
        },
        { status: 403 }
      );
    }

    if (seller.approvalStatus === "REJECTED" || seller.accountStatus === "REJECTED") {
      return NextResponse.json(
        { error: "Your seller application was rejected by the Admin." },
        { status: 403 }
      );
    }

    if (seller.accountStatus === "BLOCKED") {
      return NextResponse.json(
        { error: "Your seller account has been blocked by the Admin." },
        { status: 403 }
      );
    }

    await syncSellerSubscriptionStatus(seller.id);
    const refreshed = await prisma.seller.findUnique({
      where: { id: seller.id },
      select: { accountStatus: true },
    });

    await clearFailedLogins(rateKey);
    await setSessionCookie(seller.id, "SELLER");

    return NextResponse.json({
      seller: {
        id: seller.id,
        fullName: seller.fullName,
        phone: seller.phone,
        shopName: seller.shop?.shopName || "",
        accountStatus: refreshed?.accountStatus || seller.accountStatus,
      },
    });
  } catch (err) {
    console.error("Seller login error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
