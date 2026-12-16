import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";

const complaintSchema = z.object({
  orderNumber: z.string().trim().max(60).optional().default(""),
  subject: z.string().trim().min(3, "Subject is required").max(150),
  message: z.string().trim().min(10, "Please describe your issue").max(2000),
});

export async function POST(request: Request) {
  const customer = await requireCustomer();
  const body = await request.json();
  const parsed = complaintSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid submission" },
      { status: 400 }
    );
  }

  const complaint = await prisma.complaint.create({
    data: {
      customerId: customer?.id ?? null,
      orderNumber: parsed.data.orderNumber || "",
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: "OPEN",
    },
  });

  return NextResponse.json({ complaint }, { status: 201 });
}
