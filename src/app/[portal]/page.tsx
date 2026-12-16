import { notFound, redirect } from "next/navigation";
import { ADMIN_PORTAL_PATH } from "@/lib/constants";
import { requireAdmin } from "@/lib/session";
import { AdminPortalClient } from "@/components/AdminPortalClient";

export const dynamic = "force-dynamic";

export default async function PrivateAdminPortalPage({
  params,
}: {
  params: Promise<{ portal: string }>;
}) {
  const { portal } = await params;
  if (portal !== ADMIN_PORTAL_PATH) {
    notFound();
  }

  const admin = await requireAdmin();
  if (!admin) {
    redirect(`/${portal}/login`);
  }

  return <AdminPortalClient portalPath={portal} />;
}
