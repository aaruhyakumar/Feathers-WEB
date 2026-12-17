import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { getDatabaseShellStatus } from "@/lib/server/admin-dashboard";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewDashboard");
  if ("errorResponse" in auth) return auth.errorResponse;

  try {
    const data = await getDatabaseShellStatus();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("[api/admin/shell-status] Failed to load shell status:", err);
    return NextResponse.json(
      { error: "Unable to load store operational status from the database." },
      { status: 500 }
    );
  }
}
