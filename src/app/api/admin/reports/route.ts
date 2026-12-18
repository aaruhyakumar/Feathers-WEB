import { NextResponse, type NextRequest } from "next/server";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { ensureDbReady } from "@/db/bootstrap";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { getAuthoritativeReportsSummary } from "@/lib/server/reports-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewReports");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const perms = ROLE_PERMISSIONS[auth.user.role];
  const from = request.nextUrl.searchParams.get("from") || undefined;
  const to = request.nextUrl.searchParams.get("to") || undefined;

  const summary = await getAuthoritativeReportsSummary({
    fromDate: from,
    toDate: to,
    canViewCostAndProfit: perms.canViewCostAndProfit,
    canManageCustomers: perms.canManageCustomers,
    canManagePurchasing: perms.canManagePurchasing,
  });

  return NextResponse.json(summary, { headers: NO_STORE_HEADERS });
}
