import { prisma } from "./prisma";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function checkRateLimit(identifier: string): Promise<{
  allowed: boolean;
  retryAfterSeconds?: number;
}> {
  const record = await prisma.loginAttempt.findUnique({
    where: { identifier },
  });

  if (!record) return { allowed: true };

  const now = new Date();
  if (record.lockedUntil && record.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil(
      (record.lockedUntil.getTime() - now.getTime()) / 1000
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true };
}

export async function recordFailedLogin(identifier: string): Promise<void> {
  const now = new Date();
  const existing = await prisma.loginAttempt.findUnique({
    where: { identifier },
  });

  if (!existing) {
    await prisma.loginAttempt.create({
      data: {
        identifier,
        attempts: 1,
        lastAttemptAt: now,
      },
    });
    return;
  }

  // Reset counter if last attempt was more than LOCK_MINUTES ago
  const windowExpired =
    now.getTime() - existing.lastAttemptAt.getTime() > LOCK_MINUTES * 60 * 1000;
  const nextAttempts = windowExpired ? 1 : existing.attempts + 1;
  const lockedUntil =
    nextAttempts >= MAX_ATTEMPTS
      ? new Date(now.getTime() + LOCK_MINUTES * 60 * 1000)
      : null;

  await prisma.loginAttempt.update({
    where: { identifier },
    data: {
      attempts: nextAttempts,
      lockedUntil,
      lastAttemptAt: now,
    },
  });
}

export async function clearFailedLogins(identifier: string): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { identifier } });
}
