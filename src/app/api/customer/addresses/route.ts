import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";
import { SRI_LANKA_DISTRICTS } from "@/lib/constants";
import { isValidSriLankaPhone, normalizeSriLankaPhone } from "@/lib/format";

const addressSchema = z
  .object({
    label: z.string().trim().min(1).max(40).default("Home"),
    recipientName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(9),
    addressLine1: z.string().trim().min(3).max(200),
    addressLine2: z.string().trim().max(200).optional().default(""),
    district: z.enum(SRI_LANKA_DISTRICTS),
    isDefault: z.boolean().optional().default(false),
  })
  .refine((d) => isValidSriLankaPhone(d.phone), {
    message: "Enter a valid Sri Lankan phone number",
    path: ["phone"],
  });

export async function GET() {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const addresses = await prisma.customerAddress.findMany({
    where: { customerId: customer.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ addresses });
}

export async function POST(request: Request) {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid address" },
      { status: 400 }
    );
  }

  if (parsed.data.isDefault) {
    await prisma.customerAddress.updateMany({
      where: { customerId: customer.id },
      data: { isDefault: false },
    });
  }

  const address = await prisma.customerAddress.create({
    data: {
      customerId: customer.id,
      label: parsed.data.label,
      recipientName: parsed.data.recipientName,
      phone: normalizeSriLankaPhone(parsed.data.phone),
      addressLine1: parsed.data.addressLine1,
      addressLine2: parsed.data.addressLine2 || "",
      district: parsed.data.district,
      isDefault: parsed.data.isDefault,
    },
  });

  return NextResponse.json({ address }, { status: 201 });
}

export async function DELETE(request: Request) {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Address ID required" }, { status: 400 });
  }
  await prisma.customerAddress.deleteMany({
    where: { id, customerId: customer.id },
  });
  return NextResponse.json({ ok: true });
}
