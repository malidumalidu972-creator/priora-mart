import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/session";
import { SELLER_SUBSCRIPTION_FEE_LKR } from "@/lib/constants";

export async function GET() {
  const seller = await requireSeller({ allowOnHold: true });
  if (!seller) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [subscriptions, payments, bankSettings] = await Promise.all([
    prisma.subscription.findMany({
      where: { sellerId: seller.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.subscriptionPayment.findMany({
      where: { sellerId: seller.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.siteSetting.findMany({
      where: {
        key: {
          in: [
            "bank_name",
            "bank_account_name",
            "bank_account_no",
            "bank_branch",
            "subscription_fee_lkr",
          ],
        },
      },
    }),
  ]);

  const settingsMap = Object.fromEntries(
    bankSettings.map((s) => [s.key, s.value])
  );

  return NextResponse.json({
    accountStatus: seller.accountStatus,
    holdReason: seller.holdReason,
    subscriptions,
    payments,
    bankDetails: settingsMap,
  });
}

const renewalSchema = z.object({
  paymentMethod: z.string().trim().min(2).default("Bank Transfer"),
  referenceNumber: z.string().trim().min(2, "Payment reference number is required"),
  proofImageUrl: z.string().trim().optional().default(""),
  notes: z.string().trim().max(400).optional().default(""),
});

export async function POST(request: Request) {
  const seller = await requireSeller({ allowOnHold: true });
  if (!seller) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = renewalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid renewal payment details" },
      { status: 400 }
    );
  }

  const sub = await prisma.subscription.create({
    data: {
      sellerId: seller.id,
      planAmount: SELLER_SUBSCRIPTION_FEE_LKR,
      status: "PENDING",
      approvalStatus: "PENDING",
    },
  });

  // Never auto-activate! Admin must confirm payment first.
  const payment = await prisma.subscriptionPayment.create({
    data: {
      sellerId: seller.id,
      subscriptionId: sub.id,
      amount: SELLER_SUBSCRIPTION_FEE_LKR,
      paymentMethod: parsed.data.paymentMethod,
      referenceNumber: parsed.data.referenceNumber,
      proofImageUrl: parsed.data.proofImageUrl || "",
      paymentStatus: "PENDING",
      notes: parsed.data.notes || "Monthly subscription renewal",
    },
  });

  return NextResponse.json(
    {
      message:
        "Renewal payment submitted! Admin will verify your LKR 1,500 payment and reactivate your seller account.",
      payment,
    },
    { status: 201 }
  );
}
