import {
  ORDER_STATUS_FLOW,
  ROLE_PERMISSIONS,
  type AdminRole,
  type OrderStatus,
} from "@/config/admin";

export const ORDER_CANCELLABLE_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "pending_payment",
  "placed",
  "paid",
  "confirmed",
  "processing",
  "invoiced",
  "packed",
  "ready_for_dispatch",
]);

export const FULFILMENT_REQUIRES_PREPAID_PAID: ReadonlySet<OrderStatus> = new Set([
  "confirmed",
  "processing",
  "invoiced",
  "packed",
  "ready_for_dispatch",
  "shipped",
  "out_for_delivery",
  "delivered",
]);

export const COMMITTED_STOCK_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "paid",
  "confirmed",
  "processing",
  "invoiced",
  "packed",
  "ready_for_dispatch",
  "shipped",
  "out_for_delivery",
  "delivered",
]);

export function isValidOrderTransition(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  const allowed = ORDER_STATUS_FLOW[from];
  return allowed.includes(to);
}

export function assertValidOrderTransition(
  from: OrderStatus,
  to: OrderStatus
): void {
  if (!isValidOrderTransition(from, to)) {
    const allowed = ORDER_STATUS_FLOW[from];
    const hint =
      allowed.length > 0
        ? `Allowed next statuses from "${from}": ${allowed.join(", ")}.`
        : `Order is already in terminal status "${from}".`;
    throw new Error(`Invalid status transition from "${from}" to "${to}". ${hint}`);
  }
}

export function assertPrepaidFulfilmentAllowed(params: {
  paymentMethod: string;
  paymentStatus: string;
  targetStatus: OrderStatus;
}): void {
  if (
    params.paymentMethod !== "cod" &&
    params.paymentMethod !== "cash" &&
    FULFILMENT_REQUIRES_PREPAID_PAID.has(params.targetStatus) &&
    params.paymentStatus !== "paid"
  ) {
    throw new Error(
      `Cannot move unpaid ${params.paymentMethod.toUpperCase()} order to "${params.targetStatus}" before verified payment capture.`
    );
  }
}

export function assertRefundAllowed(
  role: AdminRole,
  amountPaise: number,
  orderTotalPaise: number,
  alreadyRefundedPaise = 0
): void {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms.canRefund) {
    throw new Error(`Role "${perms.label}" is not permitted to issue refunds.`);
  }
  if (amountPaise <= 0 || amountPaise > orderTotalPaise) {
    throw new Error("Refund amount must be between Rs 0.01 and the order total.");
  }
  if (alreadyRefundedPaise + amountPaise > orderTotalPaise) {
    throw new Error("Cumulative refunds cannot exceed the order total.");
  }
  if (
    perms.maxRefundPaise !== null &&
    alreadyRefundedPaise + amountPaise > perms.maxRefundPaise
  ) {
    throw new Error(
      `Role "${perms.label}" refund limit exceeded (max Rs ${(
        perms.maxRefundPaise / 100
      ).toLocaleString("en-IN")}). Manager or Owner approval required.`
    );
  }
}
