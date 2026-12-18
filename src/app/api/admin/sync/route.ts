import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  listSyncJobs,
  retryAllFailedSyncJobs,
  retrySyncJobAction,
} from "@/lib/server/settings-sync-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewSyncLogs");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const jobs = await listSyncJobs();
  return NextResponse.json(jobs, { headers: NO_STORE_HEADERS });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewSyncLogs");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = z
    .union([
      z.object({ jobId: z.string().uuid() }),
      z.object({ retryAll: z.literal(true) }),
    ])
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sync action." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const res =
      "jobId" in parsed.data
        ? await retrySyncJobAction(auth.user, parsed.data.jobId)
        : await retryAllFailedSyncJobs(auth.user);
    return NextResponse.json(res, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }
}
