import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { setSessionCookie } from "@/lib/session";
import { ensureInitialAdminFromEnv } from "@/lib/admin-bootstrap";
import {
  checkRateLimit,
  clearFailedLogins,
  recordFailedLogin,
} from "@/lib/rate-limit";

const adminLoginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    await ensureInitialAdminFromEnv();

    const body = await request.json();
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 }
      );
    }

    const username = parsed.data.username;
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rateKey = `admin:${username}:${ip}`;

    const limit = await checkRateLimit(rateKey);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed attempts. Locked for ${Math.ceil(
            (limit.retryAfterSeconds || 60) / 60
          )} minutes.`,
        },
        { status: 429 }
      );
    }

    const admin = await prisma.admin.findUnique({ where: { username } });
    if (!admin || !admin.isActive) {
      await recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid admin credentials" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(admin.passwordHash, parsed.data.password);
    if (!valid) {
      await recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Invalid admin credentials" },
        { status: 401 }
      );
    }

    await clearFailedLogins(rateKey);
    await prisma.admin.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    await prisma.adminActivityLog.create({
      data: {
        adminId: admin.id,
        action: "ADMIN_LOGIN",
        targetType: "Admin",
        targetId: admin.id,
        ipAddress: ip,
      },
    });

    await setSessionCookie(admin.id, "ADMIN");

    return NextResponse.json({
      admin: {
        id: admin.id,
        username: admin.username,
        fullName: admin.fullName,
      },
    });
  } catch (err) {
    console.error("Admin login error:", err);
    return NextResponse.json({ error: "Admin login failed" }, { status: 500 });
  }
}
