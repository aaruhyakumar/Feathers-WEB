import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import {
  parsePaginationQuery,
  requireAdminApi,
} from "@/lib/server/admin-gateway";
import {
  createAdminCustomer,
  CustomerAdminServiceError,
  getAdminCustomerDetail,
  listAdminCustomers,
  updateAdminCustomerAction,
} from "@/lib/server/customer-admin-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCustomers");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();

  const id = request.nextUrl.searchParams.get("id")?.trim();
  if (id) {
    const detail = await getAdminCustomerDetail(id);
    if (!detail) {
      return NextResponse.json(
        { error: "Customer not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(detail, { headers: NO_STORE_HEADERS });
  }

  const query = parsePaginationQuery(request);
  const res = await listAdminCustomers(query);
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}

const CreateCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().max(200),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit Indian PIN code"),
  gstin: z.string().trim().max(20).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCustomers");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = CreateCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid customer payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const customer = await createAdminCustomer(auth.user, parsed.data);
    return NextResponse.json(customer, { status: 201, headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof CustomerAdminServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}

const LegacyNotesSchema = z.object({
  id: z.string().uuid(),
  notes: z.string().max(1000),
});

const CustomerPatchActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("updateNotes"),
    id: z.string().uuid(),
    notes: z.string().max(1000),
  }),
  z.object({
    action: z.literal("updateProfile"),
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().min(8).max(20).optional(),
    city: z.string().trim().min(1).max(100).optional(),
    state: z.string().trim().min(1).max(100).optional(),
    pincode: z.string().trim().regex(/^[1-9]\d{5}$/).optional(),
    gstin: z.string().trim().max(20).nullable().optional(),
    tags: z.array(z.string().trim().max(40)).max(20).optional(),
    notes: z.string().max(1000).nullable().optional(),
  }),
  z.object({
    action: z.literal("setActive"),
    id: z.string().uuid(),
    isActive: z.boolean(),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("revokeSessions"),
    id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("initiatePasswordReset"),
    id: z.string().uuid(),
  }),
]);

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageCustomers");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsedAction = CustomerPatchActionSchema.safeParse(body);
  const parsedLegacy = !parsedAction.success ? LegacyNotesSchema.safeParse(body) : null;

  if (!parsedAction.success && !parsedLegacy?.success) {
    return NextResponse.json(
      { error: parsedAction.error.issues[0]?.message || "Invalid customer update." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    if (parsedLegacy?.success) {
      const updated = await updateAdminCustomerAction(auth.user, {
        action: "updateNotes",
        id: parsedLegacy.data.id,
        notes: parsedLegacy.data.notes,
      });
      return NextResponse.json(updated, { headers: NO_STORE_HEADERS });
    }

    const action = parsedAction.data!;
    if (action.action === "initiatePasswordReset") {
      const origin = `${request.nextUrl.protocol}//${request.nextUrl.host}`;
      const res = await updateAdminCustomerAction(auth.user, {
        action: "initiatePasswordReset",
        id: action.id,
        baseUrl: origin,
      });
      return NextResponse.json(res, { headers: NO_STORE_HEADERS });
    }

    const res = await updateAdminCustomerAction(auth.user, action);
    return NextResponse.json(res, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof CustomerAdminServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
