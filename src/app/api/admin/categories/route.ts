import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { slugify } from "@/lib/format";

export async function GET() {
  const categories = await prisma.category.findMany({
    where: { parentId: null },
    orderBy: { sortOrder: "asc" },
    include: {
      children: { orderBy: { sortOrder: "asc" } },
      _count: { select: { products: true } },
    },
  });
  return NextResponse.json({ categories });
}

const catSchema = z.object({
  name: z.string().trim().min(2).max(80),
  icon: z.string().trim().optional().default("Package"),
  parentId: z.string().nullable().optional(),
  sortOrder: z.number().int().optional().default(0),
});

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = catSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid category data" }, { status: 400 });
  }

  let slug = slugify(parsed.data.name) || "category";
  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) slug = `${slug}-${Date.now().toString(36)}`;

  const category = await prisma.category.create({
    data: {
      name: parsed.data.name,
      slug,
      icon: parsed.data.icon,
      parentId: parsed.data.parentId || null,
      sortOrder: parsed.data.sortOrder,
    },
  });

  await prisma.adminActivityLog.create({
    data: {
      adminId: admin.id,
      action: "CATEGORY_CREATE",
      targetType: "Category",
      targetId: category.id,
      details: { name: category.name },
    },
  });

  return NextResponse.json({ category }, { status: 201 });
}

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { id, name, icon, isActive } = body as {
    id?: string;
    name?: string;
    icon?: string;
    isActive?: boolean;
  };
  if (!id) {
    return NextResponse.json({ error: "Category ID required" }, { status: 400 });
  }

  const category = await prisma.category.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(icon !== undefined ? { icon } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
    },
  });

  return NextResponse.json({ category });
}

export async function DELETE(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Category ID required" }, { status: 400 });
  }

  const count = await prisma.product.count({
    where: { OR: [{ categoryId: id }, { subcategoryId: id }] },
  });
  if (count > 0) {
    return NextResponse.json(
      { error: "Cannot delete a category that still has products." },
      { status: 400 }
    );
  }

  await prisma.category.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
