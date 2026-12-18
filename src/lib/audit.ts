import { getDb, schema, type AppDb } from "@/db";
import type { AuthUser } from "@/lib/auth";

export type AuditExecutor = Pick<AppDb, "insert">;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function recordAuditLog(params: {
  actor: Pick<AuthUser, "id" | "email" | "role"> | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  tx?: AuditExecutor;
}): Promise<void> {
  try {
    const db = params.tx ?? getDb();
    const actorUserId =
      params.actor?.id && UUID_RE.test(params.actor.id) ? params.actor.id : null;
    await db.insert(schema.auditLogs).values({
      actorUserId,
      actorEmail: params.actor?.email ?? "system",
      actorRole: params.actor?.role ?? "system",
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      beforeData: params.beforeData ?? null,
      afterData: params.afterData ?? null,
    });
  } catch (err) {
    console.warn(
      "[audit] Failed to persist audit log entry:",
      err instanceof Error ? err.message : err
    );
  }
}
