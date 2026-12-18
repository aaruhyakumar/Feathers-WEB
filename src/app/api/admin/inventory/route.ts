import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { ensureDbReady } from "@/db/bootstrap";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";
import { getServerEnvConfig } from "@/lib/server/env-config";
import { InventoryServiceError } from "@/lib/server/inventory-math";
import {
  adjustVariantStock,
  applyStockTake,
  bulkAdjustStock,
  getInventorySummaryAndAlerts,
  listInventoryVariants,
  listStockMovements,
  updateVariantStockConfig,
} from "@/lib/server/inventory-service";

const AdjustmentReasonSchema = z.enum([
  "stock_received",
  "damage",
  "loss",
  "count_correction",
  "supplier_return",
  "allocation_change",
  "safety_buffer_change",
]);

const AdjustmentTargetSchema = z.enum([
  "both",
  "physical_stock",
  "online_allocation",
  "safety_buffer",
  "low_stock_threshold",
]);

const InventoryPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("adjust"),
    variantId: z.string().uuid(),
    mode: z.enum(["add", "remove", "set"]),
    quantity: z.number().int().nonnegative(),
    reason: AdjustmentReasonSchema,
    target: AdjustmentTargetSchema.optional(),
    note: z.string().trim().min(2),
  }),
  z.object({
    action: z.literal("bulkAdjust"),
    items: z
      .array(
        z.object({
          variantId: z.string().uuid(),
          mode: z.enum(["add", "remove", "set"]),
          quantity: z.number().int().nonnegative(),
          target: AdjustmentTargetSchema.optional(),
        })
      )
      .min(1),
    reason: AdjustmentReasonSchema,
    note: z.string().trim().min(2),
  }),
  z.object({
    action: z.literal("updateConfig"),
    variantId: z.string().uuid(),
    physicalStock: z.number().int().nonnegative().optional(),
    onlineAllocation: z.number().int().nonnegative().optional(),
    safetyBuffer: z.number().int().nonnegative().optional(),
    lowStockThreshold: z.number().int().nonnegative().optional(),
    reason: AdjustmentReasonSchema.optional(),
    note: z.string().trim().min(2),
  }),
  z.object({
    action: z.literal("stockTake"),
    entries: z
      .array(
        z.object({
          variantId: z.string().uuid(),
          countedQty: z.number().int().nonnegative(),
        })
      )
      .min(1),
    note: z.string().trim().min(2),
    applyToOnline: z.boolean().optional(),
  }),
]);

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canAdjustStock");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const canViewCost = ROLE_PERMISSIONS[auth.user.role].canViewCostAndProfit;

  const { searchParams } = new URL(request.url);
  if (searchParams.get("alerts") === "1" || searchParams.get("summary") === "1") {
    const data = await runWithServerActor(auth.user, () =>
      getInventorySummaryAndAlerts()
    );
    return NextResponse.json(data);
  }

  if (searchParams.get("movements") === "1") {
    const variantId = searchParams.get("variantId") ?? undefined;
    const reason = searchParams.get("reason") ?? undefined;
    const movements = await runWithServerActor(auth.user, () =>
      listStockMovements({ variantId, reason })
    );
    return NextResponse.json(movements);
  }

  const query = parsePaginationQuery(request);
  const result = await runWithServerActor(auth.user, () =>
    listInventoryVariants(query, { canViewCost })
  );
  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canAdjustStock");
  if ("errorResponse" in auth) return auth.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = InventoryPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid inventory operation payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const canViewCost = ROLE_PERMISSIONS[auth.user.role].canViewCostAndProfit;

  try {
    if (parsed.data.action === "adjust") {
      const updated = await adjustVariantStock(auth.user, parsed.data, {
        canViewCost,
      });
      return NextResponse.json(updated);
    }

    if (parsed.data.action === "bulkAdjust") {
      const result = await bulkAdjustStock(auth.user, parsed.data);
      return NextResponse.json(result);
    }

    if (parsed.data.action === "updateConfig") {
      const updated = await updateVariantStockConfig(auth.user, parsed.data, {
        canViewCost,
      });
      return NextResponse.json(updated);
    }

    const result = await applyStockTake(auth.user, parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof InventoryServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    if (!getServerEnvConfig().isProduction) {
      console.error("[inventory POST error]", err);
    }
    return NextResponse.json(
      { error: "Failed to process inventory operation." },
      { status: 500 }
    );
  }
}
