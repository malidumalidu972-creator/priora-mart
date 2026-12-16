import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export type SessionRole = "CUSTOMER" | "SELLER" | "ADMIN";

export interface SessionPayload {
  userId: string;
  role: SessionRole;
  exp: number;
}

const COOKIE_NAME = "priora_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET environment variable must be set (min 16 chars).");
  }
  return secret;
}

function signToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return null;
    const expected = crypto
      .createHmac("sha256", getSecret())
      .update(data)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.userId || !parsed.role || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string, role: SessionRole) {
  const exp = Date.now() + SESSION_TTL_SECONDS * 1000;
  const token = signToken({ userId, role, exp });
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export async function requireCustomer() {
  const session = await getSession();
  if (!session || session.role !== "CUSTOMER") return null;
  const customer = await prisma.customer.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      fullName: true,
      phone: true,
      addressLine1: true,
      addressLine2: true,
      district: true,
      isBlocked: true,
    },
  });
  if (!customer || customer.isBlocked) return null;
  return customer;
}

export async function syncSellerSubscriptionStatus(sellerId: string) {
  const now = new Date();
  const activeSub = await prisma.subscription.findFirst({
    where: { sellerId, status: "ACTIVE" },
    orderBy: { expiryDate: "desc" },
  });

  if (activeSub && activeSub.expiryDate && activeSub.expiryDate < now) {
    await prisma.$transaction([
      prisma.subscription.update({
        where: { id: activeSub.id },
        data: { status: "EXPIRED" },
      }),
      prisma.seller.update({
        where: { id: sellerId },
        data: {
          accountStatus: "ON_HOLD",
          holdReason: "Monthly subscription (LKR 1,500) expired. Please renew to reactivate.",
        },
      }),
    ]);
  }
}

export async function requireSeller(options?: { allowOnHold?: boolean }) {
  const session = await getSession();
  if (!session || session.role !== "SELLER") return null;

  await syncSellerSubscriptionStatus(session.userId);

  const seller = await prisma.seller.findUnique({
    where: { id: session.userId },
    include: {
      shop: true,
      subscriptions: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!seller) return null;
  if (seller.approvalStatus !== "APPROVED") return null;
  if (seller.accountStatus === "BLOCKED" || seller.accountStatus === "REJECTED") {
    return null;
  }
  if (!options?.allowOnHold && seller.accountStatus !== "ACTIVE") {
    return null;
  }

  return seller;
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return null;
  const admin = await prisma.admin.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      username: true,
      fullName: true,
      isActive: true,
    },
  });
  if (!admin || !admin.isActive) return null;
  return admin;
}
