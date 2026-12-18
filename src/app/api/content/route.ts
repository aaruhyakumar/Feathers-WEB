import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db/bootstrap";
import { getPublishedStorefrontContent } from "@/lib/server/cms-tournaments-service";

export async function GET() {
  await ensureDbReady();
  const data = await getPublishedStorefrontContent();
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
