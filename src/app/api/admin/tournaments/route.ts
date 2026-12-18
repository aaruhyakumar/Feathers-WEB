import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db/bootstrap";
import { isSafeUrl } from "@/lib/security/sanitize";
import { requireAdminApi } from "@/lib/server/admin-gateway";
import {
  listAdminTournaments,
  listTournamentRegistrations,
  OpsContentError,
  saveTournamentDrawsAndGallery,
  toggleRegistrationPaymentStatus,
  upsertAdminTournament,
} from "@/lib/server/cms-tournaments-service";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageTournaments");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();

  const regFor = request.nextUrl.searchParams.get("registrationsFor");
  if (regFor) {
    const regs = await listTournamentRegistrations(regFor);
    return NextResponse.json(regs, { headers: NO_STORE_HEADERS });
  }

  const res = await listAdminTournaments();
  return NextResponse.json(res, { headers: NO_STORE_HEADERS });
}

const UpsertTournamentSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(80),
  venue: z.string().trim().min(2).max(160),
  startDate: z.string().trim().min(4),
  endDate: z.string().nullable().optional(),
  registrationOpenAt: z.string().nullable().optional(),
  registrationCloseAt: z.string().nullable().optional(),
  categories: z.array(z.string()).min(1),
  entryFeePaise: z.number().int().nonnegative(),
  capacity: z.number().int().positive(),
  status: z.enum(["open", "closed", "completed"]),
  rules: z.string().max(4000),
  isPublished: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageTournaments");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = UpsertTournamentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid tournament data." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const res = await upsertAdminTournament(auth.user, parsed.data);
    return NextResponse.json(res, {
      status: parsed.data.id ? 200 : 201,
      headers: NO_STORE_HEADERS,
    });
  } catch (err) {
    if (err instanceof OpsContentError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}

const PatchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("togglePayment"), registrationId: z.string().uuid() }),
  z.object({
    action: z.literal("drawsGallery"),
    tournamentId: z.string().uuid(),
    draws: z.array(
      z.object({
        id: z.string(),
        round: z.string(),
        court: z.string(),
        playerA: z.string(),
        playerB: z.string(),
        score: z.string(),
        winner: z.string().nullable(),
      })
    ),
    galleryUrls: z.array(z.string().refine(isSafeUrl, "Unsafe gallery URL.")),
  }),
]);

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageTournaments");
  if ("errorResponse" in auth) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid tournament action." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();

  try {
    const res =
      parsed.data.action === "togglePayment"
        ? await toggleRegistrationPaymentStatus(auth.user, parsed.data.registrationId)
        : await saveTournamentDrawsAndGallery(
            auth.user,
            parsed.data.tournamentId,
            parsed.data.draws,
            parsed.data.galleryUrls
          );
    return NextResponse.json(res, { headers: NO_STORE_HEADERS });
  } catch (err) {
    if (err instanceof OpsContentError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: NO_STORE_HEADERS }
      );
    }
    throw err;
  }
}
