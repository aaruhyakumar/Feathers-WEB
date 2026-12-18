import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { AuthUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { hashPassword } from "@/lib/password";
import type {
  Customer,
  Order,
  PaginatedQuery,
  PaginatedResult,
  RefundRequestRecord,
  ReturnRecord,
} from "@/lib/api/types";
import { requestPasswordResetForScope } from "./auth-service";
import { hydrateOrdersDtoList } from "./order-service";

export class CustomerAdminServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "CustomerAdminServiceError";
    this.status = status;
    this.code = code;
  }
}

export const CUSTOMER_SEGMENT_THRESHOLDS = {
  highValueNetSpendPaise: 2_500_000, // INR 25,000+ net spend
  repeatMinOrders: 2,
  inactiveDays: 90,
} as const;

export type CustomerSegmentKey =
  | "new"
  | "returning"
  | "repeat"
  | "high_value"
  | "inactive";

interface SafeCustomerUserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  emailVerifiedAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}

const EXCLUDED_ORDER_STATUSES_FOR_SPEND = new Set([
  "pending_payment",
  "payment_failed",
  "cancelled",
]);

function computeCustomerMetrics(params: {
  user: SafeCustomerUserRow;
  profile?: typeof schema.customerProfiles.$inferSelect;
  orders: Array<typeof schema.orders.$inferSelect>;
  addresses: Array<typeof schema.customerAddresses.$inferSelect>;
}) {
  const { user, profile, orders, addresses } = params;

  const validOrders = orders.filter(
    (o) => !EXCLUDED_ORDER_STATUSES_FOR_SPEND.has(o.status)
  );
  const qualifyingSpendOrders = validOrders.filter(
    (o) => o.paymentStatus === "paid" || o.paymentStatus === "partially_refunded" || o.status === "delivered"
  );

  // Net lifetime spend excludes unpaid, cancelled, and refunded amounts
  const netSpentPaise = qualifyingSpendOrders.reduce(
    (sum, o) => sum + Math.max(0, o.totalPaise - (o.refundedPaise ?? 0)),
    0
  );
  const paidOrdersCount = qualifyingSpendOrders.length;
  const averageOrderValuePaise =
    paidOrdersCount > 0 ? Math.round(netSpentPaise / paidOrdersCount) : 0;

  const sortedOrders = [...orders].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );
  const latestOrder = sortedOrders[0];
  const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0];

  const lastActivityDate = latestOrder?.createdAt ?? user.lastLoginAt ?? user.createdAt;
  const daysSinceActivity =
    (Date.now() - lastActivityDate.getTime()) / (1000 * 60 * 60 * 24);

  let segment: CustomerSegmentKey;
  if (!user.isActive || (validOrders.length > 0 && daysSinceActivity > CUSTOMER_SEGMENT_THRESHOLDS.inactiveDays)) {
    segment = "inactive";
  } else if (netSpentPaise >= CUSTOMER_SEGMENT_THRESHOLDS.highValueNetSpendPaise) {
    segment = "high_value";
  } else if (paidOrdersCount >= CUSTOMER_SEGMENT_THRESHOLDS.repeatMinOrders || validOrders.length >= CUSTOMER_SEGMENT_THRESHOLDS.repeatMinOrders) {
    segment = "repeat";
  } else if (validOrders.length >= 1) {
    segment = "returning";
  } else if (daysSinceActivity > CUSTOMER_SEGMENT_THRESHOLDS.inactiveDays) {
    segment = "inactive";
  } else {
    segment = "new";
  }

  const customerDto: Customer = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone ?? defaultAddr?.phone ?? "",
    city: profile?.defaultCity || defaultAddr?.city || latestOrder?.shippingAddress?.city || "",
    state: profile?.defaultState || defaultAddr?.state || latestOrder?.shippingAddress?.state || "",
    pincode:
      profile?.defaultPincode ||
      defaultAddr?.pincode ||
      latestOrder?.shippingAddress?.pincode ||
      "",
    gstin:
      profile?.gstin ??
      (defaultAddr?.gstin || latestOrder?.shippingAddress?.gstin || null),
    ordersCount: validOrders.length,
    totalSpentPaise: netSpentPaise,
    averageOrderValuePaise,
    isActive: user.isActive,
    segment,
    tags: profile?.tags ?? [],
    notes: profile?.adminNotes ?? null,
    createdAt: user.createdAt.toISOString(),
    lastOrderAt: (latestOrder?.createdAt ?? user.createdAt).toISOString(),
  };

  return {
    customer: customerDto,
    validOrders,
    paidOrdersCount,
    averageOrderValuePaise,
    netSpentPaise,
  };
}

export async function listAdminCustomers(
  query: PaginatedQuery
): Promise<PaginatedResult<Customer>> {
  const db = getDb();

  const [userRows, profileRows, orderRows, addressRows] = await Promise.all([
    db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phone: schema.users.phone,
        isActive: schema.users.isActive,
        emailVerifiedAt: schema.users.emailVerifiedAt,
        lastLoginAt: schema.users.lastLoginAt,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .where(eq(schema.users.role, "customer")),
    db.select().from(schema.customerProfiles),
    db.select().from(schema.orders),
    db.select().from(schema.customerAddresses),
  ]);

  const profileByUser = new Map(profileRows.map((p) => [p.userId, p]));
  const ordersByUser = new Map<string, Array<typeof schema.orders.$inferSelect>>();
  const ordersByEmail = new Map<string, Array<typeof schema.orders.$inferSelect>>();
  for (const ord of orderRows) {
    if (ord.customerId) {
      const arr = ordersByUser.get(ord.customerId) ?? [];
      arr.push(ord);
      ordersByUser.set(ord.customerId, arr);
    }
    const emailKey = ord.customerEmail.toLowerCase();
    const earr = ordersByEmail.get(emailKey) ?? [];
    earr.push(ord);
    ordersByEmail.set(emailKey, earr);
  }

  const addrByUser = new Map<string, Array<typeof schema.customerAddresses.$inferSelect>>();
  for (const addr of addressRows) {
    const arr = addrByUser.get(addr.userId) ?? [];
    arr.push(addr);
    addrByUser.set(addr.userId, arr);
  }

  const allCustomers = userRows.map((user) => {
    const byId = ordersByUser.get(user.id) ?? [];
    const byEmail = ordersByEmail.get(user.email.toLowerCase()) ?? [];
    const seen = new Set(byId.map((o) => o.id));
    const mergedOrders = [...byId];
    for (const o of byEmail) {
      if (!seen.has(o.id) && !o.customerId) mergedOrders.push(o);
    }

    return computeCustomerMetrics({
      user,
      profile: profileByUser.get(user.id),
      orders: mergedOrders,
      addresses: addrByUser.get(user.id) ?? [],
    }).customer;
  });

  const q = query.search?.trim().toLowerCase() ?? "";
  const f = query.filters ?? {};
  const filtered = allCustomers.filter((c) => {
    if (f.status === "active" && !c.isActive) return false;
    if (f.status === "inactive" && c.isActive) return false;
    if (f.segment && f.segment !== "all") {
      if (f.segment === "b2b") {
        if (!c.gstin) return false;
      } else if (c.segment !== f.segment) {
        return false;
      }
    }
    if (f.dateFrom && c.createdAt && c.createdAt < f.dateFrom) return false;
    if (f.dateTo && c.createdAt && c.createdAt > `${f.dateTo}T23:59:59.999Z`) {
      return false;
    }
    if (!q) return true;
    return (
      c.id.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q) ||
      (c.gstin?.toLowerCase().includes(q) ?? false)
    );
  });

  const [sortField, sortDir] = (query.sort || "name:asc").split(":");
  const dir = sortDir === "desc" ? -1 : 1;
  const sorted = [...filtered].sort((a, b) => {
    if (sortField === "totalSpentPaise") return (a.totalSpentPaise - b.totalSpentPaise) * dir;
    if (sortField === "ordersCount") return (a.ordersCount - b.ordersCount) * dir;
    if (sortField === "lastOrderAt") return a.lastOrderAt.localeCompare(b.lastOrderAt) * dir;
    if (sortField === "createdAt") {
      return (a.createdAt ?? "").localeCompare(b.createdAt ?? "") * dir;
    }
    return a.name.localeCompare(b.name) * dir;
  });

  const page = Math.max(1, query.page || 1);
  const pageSize = Math.min(150, Math.max(1, query.pageSize || 20));
  const offset = (page - 1) * pageSize;
  const items = sorted.slice(offset, offset + pageSize);

  return {
    items,
    total: sorted.length,
    nextCursor: offset + items.length < sorted.length ? page + 1 : null,
  };
}

export async function getAdminCustomerDetail(id: string): Promise<{
  customer: Customer;
  orders: Order[];
  addresses: Array<{
    id: string;
    label: string;
    fullName: string;
    phone: string;
    line1: string;
    line2: string;
    city: string;
    state: string;
    pincode: string;
    gstin: string;
    isDefault: boolean;
    isDefaultBilling: boolean;
  }>;
  returns: ReturnRecord[];
  refunds: RefundRequestRecord[];
  activities: Array<{ id: string; type: string; summary: string; at: string }>;
  stats: {
    ordersCount: number;
    netSpentPaise: number;
    averageOrderValuePaise: number;
    refundedTotalPaise: number;
    returnsCount: number;
    activeSessionCount: number;
    segment: CustomerSegmentKey;
  };
} | null> {
  const db = getDb();

  const [userRow] = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      isActive: schema.users.isActive,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      lastLoginAt: schema.users.lastLoginAt,
      createdAt: schema.users.createdAt,
    })
    .from(schema.users)
    .where(and(eq(schema.users.id, id), eq(schema.users.role, "customer")))
    .limit(1);

  if (!userRow) return null;

  const [[profile], rawOrders, addresses, activeSessions, auditRows] =
    await Promise.all([
      db
        .select()
        .from(schema.customerProfiles)
        .where(eq(schema.customerProfiles.userId, id))
        .limit(1),
      db
        .select()
        .from(schema.orders)
        .where(
          or(
            eq(schema.orders.customerId, id),
            sql`(${schema.orders.customerId} IS NULL AND lower(${schema.orders.customerEmail}) = ${userRow.email.toLowerCase()})`
          )
        )
        .orderBy(desc(schema.orders.createdAt)),
      db
        .select()
        .from(schema.customerAddresses)
        .where(eq(schema.customerAddresses.userId, id))
        .orderBy(desc(schema.customerAddresses.isDefault)),
      db
        .select({ id: schema.sessions.id })
        .from(schema.sessions)
        .where(
          and(
            eq(schema.sessions.userId, id),
            isNull(schema.sessions.revokedAt),
            sql`${schema.sessions.expiresAt} > now()`
          )
        ),
      db
        .select({
          id: schema.auditLogs.id,
          action: schema.auditLogs.action,
          createdAt: schema.auditLogs.createdAt,
        })
        .from(schema.auditLogs)
        .where(eq(schema.auditLogs.entityId, id))
        .orderBy(desc(schema.auditLogs.createdAt))
        .limit(25),
    ]);

  const metrics = computeCustomerMetrics({
    user: userRow,
    profile,
    orders: rawOrders,
    addresses,
  });

  const orderDtos = await hydrateOrdersDtoList(rawOrders);
  const orderIds = rawOrders.map((o) => o.id);

  const [returnRows, refundRows] =
    orderIds.length > 0
      ? await Promise.all([
          db
            .select()
            .from(schema.returnRequests)
            .where(inArray(schema.returnRequests.orderId, orderIds))
            .orderBy(desc(schema.returnRequests.createdAt)),
          db
            .select()
            .from(schema.refundRequests)
            .where(inArray(schema.refundRequests.orderId, orderIds))
            .orderBy(desc(schema.refundRequests.createdAt)),
        ])
      : [[], []];

  const orderNumMap = new Map(rawOrders.map((o) => [o.id, o.orderNumber]));

  const returnsDto: ReturnRecord[] = returnRows.map((r) => ({
    id: r.id,
    returnNumber: r.returnNumber,
    orderId: r.orderId,
    orderNumber: r.orderNumber,
    customerName: userRow.name,
    customerEmail: r.customerEmail,
    reason: r.reason,
    status: r.status,
    refundStatus: r.refundStatus,
    refundAmountPaise: r.refundAmountPaise,
    refundedPaise: r.refundedPaise,
    restock: r.restocked,
    createdAt: r.createdAt.toISOString(),
  }));

  const refundsDto: RefundRequestRecord[] = refundRows.map((rf) => ({
    id: rf.id,
    orderId: rf.orderId,
    orderNumber: orderNumMap.get(rf.orderId) ?? "UNKNOWN",
    returnRequestId: rf.returnRequestId,
    cancellationId: rf.cancellationId,
    sourceType: rf.sourceType,
    reason: rf.reason,
    amountPaise: rf.amountPaise,
    gstPaise: rf.gstPaise,
    status: rf.status,
    provider: rf.provider,
    providerRefundRef: rf.providerRefundRef,
    failureReason: rf.failureReason,
    processedAt: rf.processedAt?.toISOString() ?? null,
    createdAt: rf.createdAt.toISOString(),
  }));

  const activities: Array<{ id: string; type: string; summary: string; at: string }> = [
    ...rawOrders.slice(0, 15).map((o) => ({
      id: `ord-${o.id}`,
      type: "order",
      summary: `Order ${o.orderNumber} (${o.status}) · ₹${Math.round(o.totalPaise / 100)}`,
      at: o.createdAt.toISOString(),
    })),
    ...returnRows.slice(0, 10).map((r) => ({
      id: `ret-${r.id}`,
      type: "return",
      summary: `Return ${r.returnNumber ?? r.orderNumber} (${r.status})`,
      at: r.createdAt.toISOString(),
    })),
    ...auditRows.map((a) => ({
      id: `aud-${a.id}`,
      type: "account",
      summary: a.action,
      at: a.createdAt.toISOString(),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  const refundedTotalPaise = rawOrders.reduce(
    (sum, o) => sum + (o.refundedPaise ?? 0),
    0
  );

  return {
    customer: metrics.customer,
    orders: orderDtos,
    addresses: addresses.map((a) => ({
      id: a.id,
      label: a.label,
      fullName: a.fullName,
      phone: a.phone,
      line1: a.line1,
      line2: a.line2,
      city: a.city,
      state: a.state,
      pincode: a.pincode,
      gstin: a.gstin,
      isDefault: a.isDefault,
      isDefaultBilling: a.isDefaultBilling,
    })),
    returns: returnsDto,
    refunds: refundsDto,
    activities,
    stats: {
      ordersCount: metrics.customer.ordersCount,
      netSpentPaise: metrics.netSpentPaise,
      averageOrderValuePaise: metrics.averageOrderValuePaise,
      refundedTotalPaise,
      returnsCount: returnsDto.length,
      activeSessionCount: activeSessions.length,
      segment: metrics.customer.segment ?? "new",
    },
  };
}

export async function createAdminCustomer(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  input: {
    name: string;
    email: string;
    phone: string;
    city: string;
    state: string;
    pincode: string;
    gstin?: string | null;
    notes?: string | null;
  }
): Promise<Customer> {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const [existing] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    throw new CustomerAdminServiceError(
      409,
      "EMAIL_EXISTS",
      "A user account with this email already exists."
    );
  }

  // Generate unguessable random initial password so admin never sets or views plaintext passwords
  const generatedSecret = randomBytes(24).toString("hex");
  const passwordHash = hashPassword(generatedSecret);

  const createdUser = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(schema.users)
      .values({
        name: input.name.trim(),
        email: normalizedEmail,
        phone: input.phone.trim(),
        passwordHash,
        role: "customer",
        isActive: true,
      })
      .returning({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        phone: schema.users.phone,
        isActive: schema.users.isActive,
        emailVerifiedAt: schema.users.emailVerifiedAt,
        lastLoginAt: schema.users.lastLoginAt,
        createdAt: schema.users.createdAt,
      });

    await tx.insert(schema.customerProfiles).values({
      userId: inserted.id,
      defaultCity: input.city.trim(),
      defaultState: input.state.trim(),
      defaultPincode: input.pincode.trim(),
      gstin: input.gstin?.trim() || null,
      adminNotes: input.notes?.trim() || null,
    });

    await tx.insert(schema.customerAddresses).values({
      userId: inserted.id,
      label: "Primary",
      fullName: input.name.trim(),
      phone: input.phone.trim(),
      line1: `${input.city.trim()}, ${input.state.trim()}`,
      city: input.city.trim(),
      state: input.state.trim(),
      pincode: input.pincode.trim(),
      gstin: input.gstin?.trim() || "",
      isDefault: true,
      isDefaultBilling: true,
    });

    return inserted;
  });

  await recordAuditLog({
    actor,
    action: "customer.created",
    entityType: "customer",
    entityId: createdUser.id,
    afterData: {
      email: createdUser.email,
      city: input.city.trim(),
      gstin: input.gstin?.trim() || null,
    },
  });

  const detail = await getAdminCustomerDetail(createdUser.id);
  return detail!.customer;
}

export async function updateAdminCustomerAction(
  actor: Pick<AuthUser, "id" | "name" | "email" | "role">,
  input:
    | {
        action: "updateNotes";
        id: string;
        notes: string;
      }
    | {
        action: "updateProfile";
        id: string;
        name?: string;
        phone?: string;
        city?: string;
        state?: string;
        pincode?: string;
        gstin?: string | null;
        tags?: string[];
        notes?: string | null;
      }
    | {
        action: "setActive";
        id: string;
        isActive: boolean;
        reason?: string;
      }
    | {
        action: "revokeSessions";
        id: string;
      }
    | {
        action: "initiatePasswordReset";
        id: string;
        baseUrl: string;
      }
) {
  const db = getDb();
  const [target] = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      phone: schema.users.phone,
      role: schema.users.role,
      isActive: schema.users.isActive,
    })
    .from(schema.users)
    .where(and(eq(schema.users.id, input.id), eq(schema.users.role, "customer")))
    .limit(1);

  if (!target) {
    throw new CustomerAdminServiceError(404, "NOT_FOUND", "Customer not found.");
  }

  const now = new Date();

  if (input.action === "updateNotes") {
    await db
      .insert(schema.customerProfiles)
      .values({
        userId: target.id,
        adminNotes: input.notes.trim(),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.customerProfiles.userId,
        set: {
          adminNotes: input.notes.trim(),
          updatedAt: now,
        },
      });

    await recordAuditLog({
      actor,
      action: "customer.notes_updated",
      entityType: "customer",
      entityId: target.id,
    });
    return (await getAdminCustomerDetail(target.id))!.customer;
  }

  if (input.action === "updateProfile") {
    await db.transaction(async (tx) => {
      if (input.name !== undefined || input.phone !== undefined) {
        await tx
          .update(schema.users)
          .set({
            ...(input.name !== undefined ? { name: input.name.trim() } : {}),
            ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
            updatedAt: now,
          })
          .where(eq(schema.users.id, target.id));
      }

      const [existingProf] = await tx
        .select()
        .from(schema.customerProfiles)
        .where(eq(schema.customerProfiles.userId, target.id))
        .limit(1);

      await tx
        .insert(schema.customerProfiles)
        .values({
          userId: target.id,
          defaultCity: input.city?.trim() ?? existingProf?.defaultCity ?? "",
          defaultState: input.state?.trim() ?? existingProf?.defaultState ?? "",
          defaultPincode: input.pincode?.trim() ?? existingProf?.defaultPincode ?? "",
          gstin:
            input.gstin !== undefined
              ? input.gstin?.trim() || null
              : existingProf?.gstin ?? null,
          adminNotes:
            input.notes !== undefined
              ? input.notes?.trim() || null
              : existingProf?.adminNotes ?? null,
          tags: input.tags ?? existingProf?.tags ?? [],
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: schema.customerProfiles.userId,
          set: {
            ...(input.city !== undefined ? { defaultCity: input.city.trim() } : {}),
            ...(input.state !== undefined ? { defaultState: input.state.trim() } : {}),
            ...(input.pincode !== undefined ? { defaultPincode: input.pincode.trim() } : {}),
            ...(input.gstin !== undefined ? { gstin: input.gstin?.trim() || null } : {}),
            ...(input.notes !== undefined ? { adminNotes: input.notes?.trim() || null } : {}),
            ...(input.tags !== undefined ? { tags: input.tags } : {}),
            updatedAt: now,
          },
        });
    });

    await recordAuditLog({
      actor,
      action: "customer.profile_updated",
      entityType: "customer",
      entityId: target.id,
      afterData: {
        name: input.name,
        city: input.city,
        gstin: input.gstin,
      },
    });
    return (await getAdminCustomerDetail(target.id))!.customer;
  }

  if (input.action === "setActive") {
    let revokedSessionsCount = 0;
    await db.transaction(async (tx) => {
      await tx
        .update(schema.users)
        .set({ isActive: input.isActive, updatedAt: now })
        .where(eq(schema.users.id, target.id));

      if (!input.isActive) {
        const revoked = await tx
          .update(schema.sessions)
          .set({ revokedAt: now })
          .where(
            and(
              eq(schema.sessions.userId, target.id),
              isNull(schema.sessions.revokedAt)
            )
          )
          .returning({ id: schema.sessions.id });
        revokedSessionsCount = revoked.length;
      }
    });

    await recordAuditLog({
      actor,
      action: input.isActive ? "customer.activated" : "customer.deactivated",
      entityType: "customer",
      entityId: target.id,
      afterData: {
        isActive: input.isActive,
        revokedSessionsCount,
        reason: input.reason?.trim() || null,
      },
    });

    return {
      customer: (await getAdminCustomerDetail(target.id))!.customer,
      revokedSessionsCount,
    };
  }

  if (input.action === "revokeSessions") {
    const revoked = await db
      .update(schema.sessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(schema.sessions.userId, target.id),
          isNull(schema.sessions.revokedAt)
        )
      )
      .returning({ id: schema.sessions.id });

    await recordAuditLog({
      actor,
      action: "customer.sessions_revoked",
      entityType: "customer",
      entityId: target.id,
      afterData: { revokedCount: revoked.length },
    });

    return { ok: true, revokedCount: revoked.length };
  }

  // initiatePasswordReset -> never expose raw token to admin response
  if (!target.isActive) {
    throw new CustomerAdminServiceError(
      409,
      "ACCOUNT_INACTIVE",
      "Cannot send password reset for a deactivated customer account."
    );
  }
  await requestPasswordResetForScope({
    email: target.email,
    scope: "customer",
    baseUrl: input.baseUrl,
  });

  await recordAuditLog({
    actor,
    action: "customer.admin_password_reset_initiated",
    entityType: "customer",
    entityId: target.id,
  });

  return {
    ok: true,
    message: `Secure password reset instructions issued for ${target.email}.`,
  };
}
