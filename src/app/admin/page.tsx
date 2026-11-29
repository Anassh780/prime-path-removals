import type { Metadata } from "next";

import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminLogin } from "@/components/admin/admin-login";
import { getAdminSession, isAdminAuthConfigured } from "@/lib/admin-auth";
import { fetchAdminDashboardData } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Operations",
  description: "Internal operations portal for Prime House Removals.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const session = await getAdminSession();

  if (!session) {
    return <AdminLogin authConfigured={isAdminAuthConfigured()} />;
  }

  const data = await fetchAdminDashboardData();

  return <AdminDashboard initialData={data} adminUser={session.sub} />;
}
