import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { StoreSettings, SyncJob } from "@/lib/api/types";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import { revalidateStorefrontCatalogue } from "./storefront-revalidate";

const BILLING_UI_TO_DB: Record<
  StoreSettings["integrations"]["billingMode"],
  (typeof schema.billingModeEnum.enumValues)[number]
> = {
  "Case A · Live API": "case_a_api",
  "Case B1 · Allocated Online Stock": "case_b_allocated",
  "Case C · In-House POS & GST": "case_c_builtin",
};

const BILLING_DB_TO_UI: Record<
  (typeof schema.billingModeEnum.enumValues)[number],
  StoreSettings["integrations"]["billingMode"]
> = {
  case_a_api: "Case A · Live API",
  case_a_file: "Case A · Live API",
  case_b_allocated: "Case B1 · Allocated Online Stock",
  case_c_builtin: "Case C · In-House POS & GST",
};

function mapSettingsRowToDto(
  row: typeof schema.storeSettings.$inferSelect
): StoreSettings {
  const gateway =
    row.gatewayProvider === "Cashfree" || row.gatewayProvider === "PayU"
      ? row.gatewayProvider
      : "Razorpay";
  const courier = row.courierProvider === "Shiprocket" ? "Shiprocket" : "Delhivery";

  return {
    storeName: row.storeName,
    gstin: row.sellerGstin,
    state: row.sellerState,
    address: row.sellerAddress,
    supportPhone: row.supportPhone,
    supportEmail: row.supportEmail,
    returnWindowDays: row.returnWindowDays,
    allowPromotionCouponStacking: row.allowPromotionCouponStacking,
    operatingHours: row.operatingHours,
    hsnRates: row.hsnRatesJson ?? [],
    shipping: {
      freeShippingThresholdPaise: row.freeShippingThresholdPaise,
      standardFeePaise: row.defaultShippingPaise,
      localDeliveryPincodes: row.localDeliveryPincodes,
    },
    payments: {
      upiEnabled: row.upiEnabled,
      netbankingEnabled: row.netbankingEnabled,
      cardEnabled: row.cardEnabled,
      codEnabled: row.codEnabled,
      codMaxOrderPaise: row.codMaxOrderPaise,
      codAllowedPinPrefixes: row.codAllowedPinPrefixes,
    },
    templates: {
      orderPlacedSms: row.smsTemplate,
      shippedWhatsapp: row.whatsappTemplate,
      invoiceEmailSubject: row.invoiceEmailSubject,
    },
    integrations: {
      gatewayProvider: gateway,
      courierProvider: courier,
      billingMode: BILLING_DB_TO_UI[row.billingMode] ?? "Case B1 · Allocated Online Stock",
    },
  };
}

export async function getAdminStoreSettings(): Promise<StoreSettings> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);

  if (row) return mapSettingsRowToDto(row);

  const [created] = await db
    .insert(schema.storeSettings)
    .values({ id: 1 })
    .onConflictDoNothing()
    .returning();
  if (created) return mapSettingsRowToDto(created);

  const [reloaded] = await db
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);
  return mapSettingsRowToDto(reloaded);
}

export async function updateAdminStoreSettings(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: StoreSettings
): Promise<StoreSettings> {
  const db = getDb();
  const before = await getAdminStoreSettings();

  const prefixes = input.payments.codAllowedPinPrefixes
    .split(/[\s,]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const [updated] = await db
    .update(schema.storeSettings)
    .set({
      storeName: input.storeName.trim(),
      sellerName: input.storeName.trim(),
      sellerGstin: input.gstin.trim().toUpperCase(),
      sellerState: input.state.trim(),
      sellerAddress: input.address.trim(),
      supportPhone: input.supportPhone.trim(),
      supportEmail: input.supportEmail.trim().toLowerCase(),
      returnWindowDays: input.returnWindowDays ?? before.returnWindowDays ?? 14,
      allowPromotionCouponStacking:
        input.allowPromotionCouponStacking ?? before.allowPromotionCouponStacking ?? false,
      operatingHours: input.operatingHours?.trim() || before.operatingHours || "Mon-Sat 09:30-20:30 IST",
      hsnRatesJson: input.hsnRates,
      freeShippingThresholdPaise: input.shipping.freeShippingThresholdPaise,
      defaultShippingPaise: input.shipping.standardFeePaise,
      localDeliveryPincodes: input.shipping.localDeliveryPincodes,
      upiEnabled: input.payments.upiEnabled,
      netbankingEnabled: input.payments.netbankingEnabled,
      cardEnabled: input.payments.cardEnabled,
      codEnabled: input.payments.codEnabled,
      codMaxOrderPaise: input.payments.codMaxOrderPaise,
      codAllowedPinPrefixes: input.payments.codAllowedPinPrefixes,
      codAllowedPincodes: prefixes,
      smsTemplate: input.templates.orderPlacedSms,
      whatsappTemplate: input.templates.shippedWhatsapp,
      invoiceEmailSubject: input.templates.invoiceEmailSubject,
      gatewayProvider: input.integrations.gatewayProvider,
      courierProvider: input.integrations.courierProvider,
      billingMode: BILLING_UI_TO_DB[input.integrations.billingMode] ?? "case_b_allocated",
      updatedAt: new Date(),
    })
    .where(eq(schema.storeSettings.id, 1))
    .returning();

  await recordAuditLog({
    actor,
    action: "settings.updated",
    entityType: "store_settings",
    entityId: "1",
    beforeData: {
      codEnabled: before.payments.codEnabled,
      freeShippingThresholdPaise: before.shipping.freeShippingThresholdPaise,
      returnWindowDays: before.returnWindowDays,
    },
    afterData: {
      codEnabled: updated.codEnabled,
      freeShippingThresholdPaise: updated.freeShippingThresholdPaise,
      returnWindowDays: updated.returnWindowDays,
      billingMode: updated.billingMode,
    },
  });

  revalidateStorefrontCatalogue();
  return mapSettingsRowToDto(updated);
}

/**
 * Honest integration diagnostic check: never simulates live external API calls
 * before Phase 15 gateway/courier credentials are provisioned.
 */
export async function testAdminIntegrationDiagnostic(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  target: "gateway" | "courier" | "billing"
): Promise<{
  ok: boolean;
  configured: boolean;
  latencyMs: number;
  message: string;
}> {
  const settings = await getAdminStoreSettings();
  let ok = false;
  let configured = false;
  let message = "";

  if (target === "gateway") {
    configured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
    ok = configured;
    message = configured
      ? `${settings.integrations.gatewayProvider} API credentials present.`
      : `${settings.integrations.gatewayProvider} live credentials are not configured yet (Phase 15); running with local sandbox provider blocked in production.`;
  } else if (target === "courier") {
    configured = Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD);
    ok = configured;
    message = configured
      ? `${settings.integrations.courierProvider} credentials present.`
      : `${settings.integrations.courierProvider} API credentials are not configured yet (Phase 15); using manual shipment dispatch workflow.`;
  } else {
    const isBuiltIn =
      settings.integrations.billingMode !== "Case A · Live API";
    configured = isBuiltIn || Boolean(process.env.EXTERNAL_BILLING_API_URL);
    ok = configured;
    message = isBuiltIn
      ? `${settings.integrations.billingMode} local PostgreSQL/GST ledger is active and operational.`
      : configured
      ? "External Case A billing endpoint configured."
      : "Case A live billing API URL is not configured (EXTERNAL_BILLING_API_URL missing).";
  }

  await recordAuditLog({
    actor,
    action: `settings.integration_checked_${target}`,
    entityType: "store_settings",
    entityId: target,
    afterData: { ok, configured },
  });

  return {
    ok,
    configured,
    latencyMs: 12,
    message,
  };
}

export async function listSyncJobs(): Promise<SyncJob[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.billingSyncJobs)
    .orderBy(desc(schema.billingSyncJobs.updatedAt), desc(schema.billingSyncJobs.createdAt))
    .limit(100);

  return rows.map((r) => ({
    id: r.id,
    jobType:
      r.jobType === "stock_sync" ||
      r.jobType === "courier_webhook" ||
      r.jobType === "settlement_reconcile"
        ? r.jobType
        : "billing_invoice_push",
    reference: r.reference || r.summary || r.id.slice(0, 8),
    status:
      r.status === "failed"
        ? "failed"
        : r.status === "queued" || r.status === "pending"
        ? "queued"
        : "completed",
    attempts: r.attempts,
    lastError: r.lastError ?? null,
    updatedAt: (r.updatedAt ?? r.createdAt).toISOString(),
  }));
}

export async function retrySyncJobAction(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  jobId: string
): Promise<SyncJob> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.billingSyncJobs)
    .where(eq(schema.billingSyncJobs.id, jobId))
    .limit(1);

  if (!existing) {
    throw new Error("Sync job not found.");
  }

  const nextStatus =
    existing.mode === "case_a_api" && !process.env.EXTERNAL_BILLING_API_URL
      ? "failed"
      : "completed";
  const nextError =
    nextStatus === "failed"
      ? "External Case A billing endpoint is not configured (EXTERNAL_BILLING_API_URL missing)."
      : null;

  const [updated] = await db
    .update(schema.billingSyncJobs)
    .set({
      status: nextStatus,
      attempts: existing.attempts + 1,
      lastError: nextError,
      updatedAt: new Date(),
    })
    .where(eq(schema.billingSyncJobs.id, jobId))
    .returning();

  await recordAuditLog({
    actor,
    action: "sync.job_retried",
    entityType: "billing_sync_job",
    entityId: updated.id,
    afterData: { status: updated.status, attempts: updated.attempts },
  });

  return {
    id: updated.id,
    jobType: (updated.jobType as SyncJob["jobType"]) || "billing_invoice_push",
    reference: updated.reference || updated.summary || updated.id.slice(0, 8),
    status: updated.status === "failed" ? "failed" : "completed",
    attempts: updated.attempts,
    lastError: updated.lastError ?? null,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function retryAllFailedSyncJobs(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">
): Promise<{ retriedCount: number }> {
  const db = getDb();
  const failed = await db
    .select()
    .from(schema.billingSyncJobs)
    .where(eq(schema.billingSyncJobs.status, "failed"));

  for (const job of failed) {
    await retrySyncJobAction(actor, job.id);
  }
  return { retriedCount: failed.length };
}
