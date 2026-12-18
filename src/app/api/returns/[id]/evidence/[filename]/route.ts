import { NextResponse, type NextRequest } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  readAuthorizedReturnEvidence,
  ReturnServiceError,
} from "@/lib/server/return-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string; filename: string }> }
) {
  await ensureDbReady();
  const { id, filename } = await context.params;

  const adminAuth = await requireAdminApi(request, "canManageOrders");
  const adminUser = "user" in adminAuth ? adminAuth.user : null;
  const sessionCustomer = adminUser
    ? null
    : await requireCustomerUser().catch(() => null);

  if (!adminUser && !sessionCustomer) {
    return NextResponse.json(
      { error: "Authentication required to access return evidence." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const file = await readAuthorizedReturnEvidence({
      returnId: id,
      filename,
      adminUser,
      sessionCustomer,
    });
    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof ReturnServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
