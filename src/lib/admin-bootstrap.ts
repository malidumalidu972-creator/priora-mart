import { prisma } from "./prisma";
import { hashPassword } from "./password";

/**
 * Ensures an Admin account exists for environment variables
 * ADMIN_USERNAME and ADMIN_PASSWORD if that username is not yet in the Admins table.
 * Never hardcodes credentials in source code.
 */
export async function ensureInitialAdminFromEnv(): Promise<void> {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    return;
  }

  const existing = await prisma.admin.findUnique({ where: { username } });
  if (existing) return;

  const passwordHash = await hashPassword(password);
  await prisma.admin.create({
    data: {
      username,
      fullName: "Marketplace Owner",
      passwordHash,
      isActive: true,
    },
  });
}
