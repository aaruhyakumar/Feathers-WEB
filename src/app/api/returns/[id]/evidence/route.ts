import { NextResponse, type NextRequest } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";
import {
  ReturnServiceError,
  uploadReturnEvidence,
} from "@/lib/server/return-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  await ensureDbReady();
  const sessionCustomer = await requireCustomerUser().catch(() => null);
  const { id } = await context.params;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const contact = formData?.get("contact");

  if (!file || typeof file === "string") {
    return NextResponse.json(
      { error: "Upload a valid image file under form field 'file'." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const result = await uploadReturnEvidence({
      returnId: id,
      sessionCustomer,
      contact: typeof contact === "string" ? contact : undefined,
      file: {
        declaredMime: file.type || "application/octet-stream",
        originalName: file.name || "evidence.jpg",
        buffer,
      },
    });
    return NextResponse.json(result, { status: 201, headers: NO_STORE_HEADERS });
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
