import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";
import { SRI_LANKA_DISTRICTS } from "@/lib/constants";
import { hashPassword, verifyPassword } from "@/lib/password";

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  district: z.enum(SRI_LANKA_DISTRICTS),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function GET() {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ customer });
}

export async function PATCH(request: Request) {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile data" },
      { status: 400 }
    );
  }

  const updateData: {
    fullName: string;
    addressLine1: string;
    addressLine2: string;
    district: string;
    passwordHash?: string;
  } = {
    fullName: parsed.data.fullName,
    addressLine1: parsed.data.addressLine1,
    addressLine2: parsed.data.addressLine2 || "",
    district: parsed.data.district,
  };

  if (parsed.data.newPassword) {
    if (!parsed.data.currentPassword) {
      return NextResponse.json(
        { error: "Current password is required to set a new password" },
        { status: 400 }
      );
    }
    const fullRecord = await prisma.customer.findUnique({
      where: { id: customer.id },
      select: { passwordHash: true },
    });
    if (!fullRecord || !(await verifyPassword(fullRecord.passwordHash, parsed.data.currentPassword))) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }
    updateData.passwordHash = await hashPassword(parsed.data.newPassword);
  }

  const updated = await prisma.customer.update({
    where: { id: customer.id },
    data: updateData,
    select: {
      id: true,
      fullName: true,
      phone: true,
      addressLine1: true,
      addressLine2: true,
      district: true,
    },
  });

  return NextResponse.json({ customer: updated });
}
