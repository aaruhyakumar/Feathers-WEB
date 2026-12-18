import { NextResponse, type NextRequest } from "next/server";
import { recordAuditLog } from "@/lib/audit";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  getStorageProvider,
  validateProductMediaUpload,
} from "@/lib/server/storage";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json(
      { error: "Expected multipart/form-data upload payload." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing upload file." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateProductMediaUpload({
    declaredMime: file.type,
    originalName: file.name,
    buffer,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const stored = await getStorageProvider().putProductMedia({
    buffer,
    ext: validation.ext,
    mimeType: validation.mimeType,
  });

  await recordAuditLog({
    actor: auth.user,
    action: "admin.media_uploaded",
    entityType: "media",
    entityId: stored.filename,
    afterData: {
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      url: stored.url,
    },
  });

  return NextResponse.json(stored, { status: 201 });
}
