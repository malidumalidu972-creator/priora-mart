import { notFound } from "next/navigation";
import { ADMIN_PORTAL_PATH } from "@/lib/constants";
import { AdminLoginClient } from "@/components/AdminLoginClient";

export default async function AdminLoginPage({
  params,
}: {
  params: Promise<{ portal: string }>;
}) {
  const { portal } = await params;
  if (portal !== ADMIN_PORTAL_PATH) {
    notFound();
  }

  return <AdminLoginClient portalPath={portal} />;
}
