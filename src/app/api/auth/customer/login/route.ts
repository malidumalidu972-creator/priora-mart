import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { setSessionCookie } from "@/lib/session";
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
    const rateKey = `customer:${phone}`;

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

    const customer = await prisma.customer.findUnique({ where: { phone } });
    if (!customer) {
      await recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid phone number or password" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(customer.passwordHash, parsed.data.password);
    if (!valid) {
      await recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid phone number or password" },
        { status: 401 }
      );
    }

    if (customer.isBlocked) {
      return NextResponse.json(
        { error: "Your account has been suspended. Please contact support." },
        { status: 403 }
      );
    }

    await clearFailedLogins(rateKey);
    await setSessionCookie(customer.id, "CUSTOMER");

    return NextResponse.json({
      customer: {
        id: customer.id,
        fullName: customer.fullName,
        phone: customer.phone,
        district: customer.district,
      },
    });
  } catch (err) {
    console.error("Customer login error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
