import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type {
  ContentState,
  CuratedRail,
  HomepageBanner,
  Registration,
  TournamentDrawMatch,
  TournamentExtended,
} from "@/lib/api/types";
import { recordAuditLog } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth";
import { isSafeUrl } from "@/lib/security/sanitize";
import { revalidateStorefrontCatalogue } from "./storefront-revalidate";

export class OpsContentError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "OpsContentError";
    this.status = status;
    this.code = code;
  }
}

function sanitizePlainOrRichText(raw: string): string {
  return raw
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/<\s*style[^>]*>[\s\S]*?<\s*\/\s*style\s*>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "")
    .trim();
}

export async function getAdminContentState(): Promise<ContentState> {
  const db = getDb();
  const [bannerRows, railRows] = await Promise.all([
    db
      .select()
      .from(schema.storeBanners)
      .orderBy(asc(schema.storeBanners.sortOrder), desc(schema.storeBanners.createdAt)),
    db.select().from(schema.storeCuratedRails),
  ]);

  const banners: HomepageBanner[] = bannerRows.map((b) => ({
    id: b.externalKey || b.id,
    title: b.title,
    subtitle: b.subtitle,
    ctaLabel: b.ctaLabel,
    ctaHref: b.ctaHref,
    imageUrl: b.imageUrl,
    scheduledPublishAt: b.scheduledPublishAt.toISOString(),
    isActive: b.isActive,
  }));

  const rails: CuratedRail[] = railRows.map((r) => ({
    id: r.id,
    key: r.railKey === "best_sellers" ? "best_sellers" : "new_arrivals",
    title: r.title,
    scheduledPublishAt: r.scheduledPublishAt.toISOString(),
    productIds: r.productIds ?? [],
  }));

  return { banners, rails };
}

export async function getPublishedStorefrontContent() {
  const db = getDb();
  const now = Date.now();
  const [state, blockRows] = await Promise.all([
    getAdminContentState(),
    db.select().from(schema.cmsBlocks),
  ]);

  return {
    banners: state.banners.filter(
      (b) => b.isActive && new Date(b.scheduledPublishAt).getTime() <= now
    ),
    rails: state.rails.filter(
      (r) => new Date(r.scheduledPublishAt).getTime() <= now
    ),
    blocks: blockRows
      .filter((bl) => bl.isPublished && bl.scheduledPublishAt.getTime() <= now)
      .map((bl) => ({
        slug: bl.slug,
        title: bl.title,
        bodyText: bl.bodyText,
        seoTitle: bl.seoTitle,
        seoDescription: bl.seoDescription,
      })),
  };
}

export async function saveAdminBanners(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  banners: HomepageBanner[]
): Promise<ContentState> {
  const db = getDb();
  for (const b of banners) {
    if (!isSafeUrl(b.ctaHref)) {
      throw new OpsContentError(400, "UNSAFE_URL", `Unsafe CTA URL "${b.ctaHref}".`);
    }
    if (!isSafeUrl(b.imageUrl)) {
      throw new OpsContentError(400, "UNSAFE_URL", `Unsafe image URL "${b.imageUrl}".`);
    }
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.storeBanners);
    for (let i = 0; i < banners.length; i++) {
      const b = banners[i];
      const scheduled = new Date(b.scheduledPublishAt);
      await tx.insert(schema.storeBanners).values({
        externalKey: b.id,
        title: sanitizePlainOrRichText(b.title),
        subtitle: sanitizePlainOrRichText(b.subtitle),
        ctaLabel: sanitizePlainOrRichText(b.ctaLabel),
        ctaHref: b.ctaHref.trim(),
        imageUrl: b.imageUrl.trim(),
        scheduledPublishAt: Number.isNaN(scheduled.getTime()) ? new Date() : scheduled,
        isActive: b.isActive,
        sortOrder: i,
      });
    }
  });

  await recordAuditLog({
    actor,
    action: "content.banners_saved",
    entityType: "store_banners",
    entityId: `${banners.length}`,
    afterData: { count: banners.length },
  });
  revalidateStorefrontCatalogue();

  return getAdminContentState();
}

export async function saveAdminRails(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  rails: CuratedRail[]
): Promise<ContentState> {
  const db = getDb();
  await db.transaction(async (tx) => {
    for (const r of rails) {
      const scheduled = new Date(r.scheduledPublishAt);
      const publishAt = Number.isNaN(scheduled.getTime()) ? new Date() : scheduled;
      const [existing] = await tx
        .select({ id: schema.storeCuratedRails.id })
        .from(schema.storeCuratedRails)
        .where(eq(schema.storeCuratedRails.railKey, r.key))
        .limit(1);
      if (existing) {
        await tx
          .update(schema.storeCuratedRails)
          .set({
            title: sanitizePlainOrRichText(r.title),
            scheduledPublishAt: publishAt,
            productIds: r.productIds,
            updatedAt: new Date(),
          })
          .where(eq(schema.storeCuratedRails.id, existing.id));
      } else {
        await tx.insert(schema.storeCuratedRails).values({
          railKey: r.key,
          title: sanitizePlainOrRichText(r.title),
          scheduledPublishAt: publishAt,
          productIds: r.productIds,
        });
      }
    }
  });

  await recordAuditLog({
    actor,
    action: "content.rails_saved",
    entityType: "store_curated_rails",
    entityId: `${rails.length}`,
    afterData: { keys: rails.map((r) => r.key) },
  });
  revalidateStorefrontCatalogue();

  return getAdminContentState();
}

function mapDbTournamentExtended(
  row: typeof schema.tournaments.$inferSelect
): TournamentExtended {
  const cats =
    row.categoriesJson && row.categoriesJson.length > 0
      ? row.categoriesJson
      : row.category
          .split(/[,/]+/)
          .map((s) => s.trim())
          .filter(Boolean);

  const normalizedStatus: "open" | "closed" | "completed" =
    row.status === "completed"
      ? "completed"
      : row.status === "closed" || !row.isOpen
      ? "closed"
      : "open";

  return {
    tournament: {
      id: row.id,
      title: row.title,
      city: row.city,
      venue: row.venue,
      startDate: row.startDate,
      categories: cats.length > 0 ? cats : [row.category],
      entryFeePaise: row.entryFeePaise,
      capacity: row.maxSlots,
      registrationsCount: row.registeredCount,
      status: normalizedStatus,
    },
    rules: row.rules ?? "",
    draws: (row.draws ?? []) as TournamentDrawMatch[],
    galleryUrls: row.galleryUrls ?? [],
  };
}

export async function listAdminTournaments(): Promise<TournamentExtended[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.tournaments)
    .orderBy(asc(schema.tournaments.startDate));
  return rows.map(mapDbTournamentExtended);
}

export async function upsertAdminTournament(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  input: {
    id?: string;
    title: string;
    city: string;
    venue: string;
    startDate: string;
    endDate?: string | null;
    registrationOpenAt?: string | null;
    registrationCloseAt?: string | null;
    categories: string[];
    entryFeePaise: number;
    capacity: number;
    status: "open" | "closed" | "completed";
    rules: string;
    isPublished?: boolean;
  }
): Promise<TournamentExtended> {
  const db = getDb();
  const cleanTitle = sanitizePlainOrRichText(input.title);
  const slugBase = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const categories = Array.from(
    new Set(input.categories.map((c) => sanitizePlainOrRichText(c)).filter(Boolean))
  );
  const categoryText = categories.join(", ") || "Open Division";

  const values = {
    title: cleanTitle,
    city: sanitizePlainOrRichText(input.city),
    venue: sanitizePlainOrRichText(input.venue),
    startDate: input.startDate.trim(),
    endDate: input.endDate?.trim() || null,
    registrationOpenAt: input.registrationOpenAt?.trim() || null,
    registrationCloseAt: input.registrationCloseAt?.trim() || null,
    category: categoryText,
    categoriesJson: categories,
    rules: sanitizePlainOrRichText(input.rules),
    status: input.status,
    isOpen: input.status === "open",
    isPublished: input.isPublished ?? true,
    entryFeePaise: Math.max(0, input.entryFeePaise),
    maxSlots: Math.max(2, input.capacity),
    updatedAt: new Date(),
  };

  let row: typeof schema.tournaments.$inferSelect;
  if (input.id) {
    const [existing] = await db
      .select()
      .from(schema.tournaments)
      .where(eq(schema.tournaments.id, input.id))
      .limit(1);
    if (!existing) {
      throw new OpsContentError(404, "TOURNAMENT_NOT_FOUND", "Tournament not found.");
    }
    if (values.maxSlots < existing.registeredCount) {
      throw new OpsContentError(
        409,
        "CAPACITY_BELOW_REGISTERED",
        `Capacity cannot be reduced below current confirmed entries (${existing.registeredCount}).`
      );
    }
    const [u] = await db
      .update(schema.tournaments)
      .set(values)
      .where(eq(schema.tournaments.id, existing.id))
      .returning();
    row = u;
  } else {
    const [c] = await db
      .insert(schema.tournaments)
      .values({
        ...values,
        slug: `${slugBase || "tournament"}-${Date.now().toString().slice(-5)}`,
        registeredCount: 0,
      })
      .returning();
    row = c;
  }

  await recordAuditLog({
    actor,
    action: input.id ? "tournament.updated" : "tournament.created",
    entityType: "tournament",
    entityId: row.id,
    afterData: { title: row.title, status: row.status, capacity: row.maxSlots },
  });

  return mapDbTournamentExtended(row);
}

export async function listTournamentRegistrations(
  tournamentId: string
): Promise<Registration[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.tournamentRegistrations)
    .where(eq(schema.tournamentRegistrations.tournamentId, tournamentId))
    .orderBy(desc(schema.tournamentRegistrations.createdAt));

  return rows.map((r) => ({
    id: r.id,
    tournamentId: r.tournamentId,
    playerName: r.playerName,
    email: r.email,
    phone: r.phone,
    category: r.division,
    paymentStatus: r.paymentStatus === "paid" ? "paid" : "pending",
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function toggleRegistrationPaymentStatus(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  registrationId: string
): Promise<Registration> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.tournamentRegistrations)
    .where(eq(schema.tournamentRegistrations.id, registrationId))
    .limit(1);
  if (!existing) {
    throw new OpsContentError(404, "REGISTRATION_NOT_FOUND", "Registration not found.");
  }

  const nextStatus = existing.paymentStatus === "paid" ? "pending" : "paid";
  const [updated] = await db
    .update(schema.tournamentRegistrations)
    .set({ paymentStatus: nextStatus, updatedAt: new Date() })
    .where(eq(schema.tournamentRegistrations.id, registrationId))
    .returning();

  await recordAuditLog({
    actor,
    action: "tournament.registration_payment_updated",
    entityType: "tournament_registration",
    entityId: updated.id,
    beforeData: { paymentStatus: existing.paymentStatus },
    afterData: { paymentStatus: updated.paymentStatus },
  });

  return {
    id: updated.id,
    tournamentId: updated.tournamentId,
    playerName: updated.playerName,
    email: updated.email,
    phone: updated.phone,
    category: updated.division,
    paymentStatus: updated.paymentStatus === "paid" ? "paid" : "pending",
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function saveTournamentDrawsAndGallery(
  actor: Pick<AuthUser, "id" | "email" | "role" | "name">,
  tournamentId: string,
  draws: TournamentDrawMatch[],
  galleryUrls: string[]
): Promise<TournamentExtended> {
  for (const url of galleryUrls) {
    if (!isSafeUrl(url)) {
      throw new OpsContentError(400, "UNSAFE_URL", `Unsafe tournament gallery URL "${url}".`);
    }
  }
  const db = getDb();
  const [updated] = await db
    .update(schema.tournaments)
    .set({
      draws,
      galleryUrls: galleryUrls.map((u) => u.trim()),
      updatedAt: new Date(),
    })
    .where(eq(schema.tournaments.id, tournamentId))
    .returning();

  if (!updated) {
    throw new OpsContentError(404, "TOURNAMENT_NOT_FOUND", "Tournament not found.");
  }

  await recordAuditLog({
    actor,
    action: "tournament.draws_gallery_updated",
    entityType: "tournament",
    entityId: updated.id,
    afterData: { drawsCount: draws.length, galleryCount: galleryUrls.length },
  });

  return mapDbTournamentExtended(updated);
}
