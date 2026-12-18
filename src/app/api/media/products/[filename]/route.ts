import { NextResponse, type NextRequest } from "next/server";
import { getStorageProvider } from "@/lib/server/storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const media = await getStorageProvider().readProductMedia(filename);
  if (!media) {
    return NextResponse.json({ error: "Media asset not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(media.buffer), {
    status: 200,
    headers: {
      "Content-Type": media.mimeType,
      "Content-Length": String(media.buffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
