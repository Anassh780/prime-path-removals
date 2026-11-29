import { NextResponse } from "next/server";

import { getAdminSession } from "@/lib/admin-auth";
import { fetchAdminDashboardData } from "@/lib/admin-data";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const data = await fetchAdminDashboardData();
  return NextResponse.json(data, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
