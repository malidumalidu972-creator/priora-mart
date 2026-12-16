import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/session";

const patchSchema = z.object({
  quantity: z.number().int().min(0).max(99),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { itemId } = await context.params;
  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quantity" }, { status: 400 });
  }

  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: { customerId: customer.id } },
    include: { product: true, variant: true },
  });

  if (!item) {
    return NextResponse.json({ error: "Cart item not found" }, { status: 404 });
  }

  if (parsed.data.quantity === 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
    return NextResponse.json({ ok: true });
  }

  const maxStock = item.variant ? item.variant.stock : item.product.totalStock;
  if (parsed.data.quantity > maxStock) {
    return NextResponse.json(
      { error: `Only ${maxStock} units available` },
      { status: 400 }
    );
  }

  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity: parsed.data.quantity },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  const customer = await requireCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { itemId } = await context.params;
  await prisma.cartItem.deleteMany({
    where: { id: itemId, cart: { customerId: customer.id } },
  });

  return NextResponse.json({ ok: true });
}
