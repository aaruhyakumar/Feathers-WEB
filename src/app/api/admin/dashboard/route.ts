import { NextResponse, type NextRequest } from "next/server";
import type { DashboardChartRange } from "@/lib/api/types";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { getDatabaseDashboardSummary } from "@/lib/server/admin-dashboard";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewDashboard");
  if ("errorResponse" in auth) return auth.errorResponse;

  const raw = request.nextUrl.searchParams.get("range");
  const range: DashboardChartRange =
    raw === "day" || raw === "month" ? raw : "week";

  try {
    const data = await getDatabaseDashboardSummary(range);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("[api/admin/dashboard] Failed to load dashboard summary:", err);
    return NextResponse.json(
      { error: "Unable to load authoritative dashboard metrics from the database." },
      { status: 500 }
    );
  }
}
