import { NextResponse, type NextRequest } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import { sweepExpiredReservations } from "@/lib/server/inventory-service";

/**
 * Background sweep endpoint: releases expired 15-minute stock reservations
 * and reconciles physical_stock vs online_allocation invariants.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canAdjustStock");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const result = await sweepExpiredReservations({ actor: auth.user });

  return NextResponse.json({
    ok: true,
    ...result,
  });
}
