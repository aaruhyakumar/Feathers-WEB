import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { type AdminRole } from "@/config/admin";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { RoleSchema, type AuditEntry, type PaginatedResult } from "@/lib/api/types";
import { parsePaginationQuery, requireAdminApi } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canViewSyncLogs");
  if ("errorResponse" in auth) return auth.errorResponse;

  await ensureDbReady();
  const db = getDb();
  const query = parsePaginationQuery(request);

  const conditions: SQL[] = [];
  const actorRoleFilter = query.filters?.actorRole;
  if (actorRoleFilter && actorRoleFilter !== "all") {
    conditions.push(eq(schema.auditLogs.actorRole, actorRoleFilter));
  }
  const entityTypeFilter = query.filters?.entityType;
  if (entityTypeFilter && entityTypeFilter !== "all") {
    conditions.push(eq(schema.auditLogs.entityType, entityTypeFilter));
  }
  if (query.search) {
    const pattern = `%${query.search}%`;
    const searchCond = or(
      ilike(schema.auditLogs.action, pattern),
      ilike(schema.auditLogs.actorEmail, pattern),
      ilike(schema.auditLogs.entityId, pattern)
    );
    if (searchCond) conditions.push(searchCond);
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(schema.auditLogs)
    .where(whereClause);

  const offset = (query.page - 1) * query.pageSize;
  const rows = await db
    .select()
    .from(schema.auditLogs)
    .where(whereClause)
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(query.pageSize)
    .offset(offset);

  const items: AuditEntry[] = rows.map((row) => {
    const parsedRole = RoleSchema.safeParse(row.actorRole);
    const actorRole: AdminRole = parsedRole.success ? parsedRole.data : "viewer";
    return {
      id: row.id,
      actorId: row.actorUserId ?? row.actorEmail,
      actorName: row.actorEmail,
      actorRole,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      reason:
        row.afterData && typeof row.afterData.reason === "string"
          ? row.afterData.reason
          : null,
      beforeSummary: row.beforeData ? JSON.stringify(row.beforeData) : null,
      afterSummary: row.afterData ? JSON.stringify(row.afterData) : null,
      createdAt: row.createdAt.toISOString(),
    };
  });

  const result: PaginatedResult<AuditEntry> = {
    items,
    total,
    nextCursor: offset + items.length < total ? query.page + 1 : null,
  };
  return NextResponse.json(result);
}
