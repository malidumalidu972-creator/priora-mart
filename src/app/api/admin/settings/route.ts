import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [settings, banners, discounts, complaints] = await Promise.all([
    prisma.siteSetting.findMany(),
    prisma.banner.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.discount.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.complaint.findMany({
      orderBy: { createdAt: "desc" },
      include: { customer: { select: { fullName: true, phone: true } } },
    }),
  ]);

  return NextResponse.json({
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
    banners,
    discounts,
    complaints,
  });
}

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

  // 1. Update site settings key-value map
  if (body.type === "settings" && body.values) {
    const entries = Object.entries(body.values as Record<string, string>);
    for (const [key, value] of entries) {
      await prisma.siteSetting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) },
      });
    }
    await prisma.adminActivityLog.create({
      data: {
        adminId: admin.id,
        action: "SETTINGS_UPDATE",
        targetType: "SiteSetting",
      },
    });
    return NextResponse.json({ ok: true });
  }

  // 2. Secure Admin Password Change
  if (body.type === "change_password") {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(12, "Admin password must be at least 12 characters"),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password" },
        { status: 400 }
      );
    }

    const record = await prisma.admin.findUnique({ where: { id: admin.id } });
    if (
      !record ||
      !(await verifyPassword(record.passwordHash, parsed.data.currentPassword))
    ) {
      return NextResponse.json(
        { error: "Current admin password is incorrect" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await prisma.admin.update({
      where: { id: admin.id },
      data: { passwordHash },
    });

    await prisma.adminActivityLog.create({
      data: {
        adminId: admin.id,
        action: "ADMIN_PASSWORD_CHANGED",
        targetType: "Admin",
        targetId: admin.id,
      },
    });

    return NextResponse.json({ ok: true });
  }

  // 3. Create or update Banner
  if (body.type === "banner_create") {
    const banner = await prisma.banner.create({
      data: {
        title: String(body.title || "Promotional Banner"),
        subtitle: String(body.subtitle || ""),
        imageUrl: String(body.imageUrl || "/banners/hero-flash-deals.svg"),
        linkUrl: String(body.linkUrl || "/products"),
        placement: body.placement || "HERO",
        sortOrder: Number(body.sortOrder || 0),
        isActive: true,
      },
    });
    return NextResponse.json({ banner }, { status: 201 });
  }

  if (body.type === "banner_delete" && body.id) {
    await prisma.banner.delete({ where: { id: String(body.id) } });
    return NextResponse.json({ ok: true });
  }

  // 4. Create or delete Discount
  if (body.type === "discount_create") {
    const discount = await prisma.discount.create({
      data: {
        title: String(body.title || "Promo Discount"),
        code: body.code ? String(body.code).toUpperCase().trim() : null,
        discountType: body.discountType === "FIXED" ? "FIXED" : "PERCENTAGE",
        value: Number(body.value || 10),
        minOrderAmount: body.minOrderAmount ? Number(body.minOrderAmount) : null,
        isActive: true,
      },
    });
    return NextResponse.json({ discount }, { status: 201 });
  }

  if (body.type === "discount_delete" && body.id) {
    await prisma.discount.delete({ where: { id: String(body.id) } });
    return NextResponse.json({ ok: true });
  }

  // 5. Update Complaint status
  if (body.type === "complaint_update" && body.id) {
    await prisma.complaint.update({
      where: { id: String(body.id) },
      data: {
        status: body.status || "IN_REVIEW",
        adminNotes: String(body.adminNotes || ""),
      },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported settings action" }, { status: 400 });
}
