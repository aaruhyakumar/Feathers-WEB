import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  getAdminStoreSettings,
  testAdminIntegrationDiagnostic,
  updateAdminStoreSettings,
} from "@/lib/server/settings-sync-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canEditSettings");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const res = await getAdminStoreSettings();
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}

const SettingsSchema = z.object({
  storeName: z.string().trim().min(2).max(120),
  gstin: z.string().trim().min(10).max(20),
  state: z.string().trim().min(2).max(80),
  address: z.string().trim().min(2).max(300),
  supportPhone: z.string().trim().min(5).max(30),
  supportEmail: z.string().trim().email().max(120),
  returnWindowDays: z.number().int().min(1).max(60).optional(),
  allowPromotionCouponStacking: z.boolean().optional(),
  operatingHours: z.string().trim().max(120).optional(),
  hsnRates: z.array(
    z.object({
      hsnCode: z.string().trim().min(2).max(16),
      description: z.string().trim().max(200),
      gstRateBps: z.number().int().min(0).max(2800),
    })
  ),
  shipping: z.object({
    freeShippingThresholdPaise: z.number().int().nonnegative(),
    standardFeePaise: z.number().int().nonnegative(),
    localDeliveryPincodes: z.string(),
  }),
  payments: z.object({
    upiEnabled: z.boolean(),
    netbankingEnabled: z.boolean(),
    cardEnabled: z.boolean(),
    codEnabled: z.boolean(),
    codMaxOrderPaise: z.number().int().nonnegative(),
    codAllowedPinPrefixes: z.string(),
  }),
  templates: z.object({
    orderPlacedSms: z.string(),
    shippedWhatsapp: z.string(),
    invoiceEmailSubject: z.string(),
  }),
  integrations: z.object({
    gatewayProvider: z.enum(["Razorpay", "Cashfree", "PayU"]),
    courierProvider: z.enum(["Delhivery", "Shiprocket"]),
    billingMode: z.enum([
      "Case A · Live API",
      "Case B1 · Allocated Online Stock",
      "Case C · In-House POS & GST",
    ]),
  }),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canEditSettings");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = SettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const res = await updateAdminStoreSettings(auth.user, parsed.data);
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canEditSettings");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ target: z.enum(["gateway", "courier", "billing"]) })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid integration target." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const res = await testAdminIntegrationDiagnostic(auth.user, parsed.data.target);
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}
