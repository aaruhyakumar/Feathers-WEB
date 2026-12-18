/**
 * Authoritative pure inventory calculations and invariant checks.
 * Shared across admin, storefront, checkout, webhook, and sweep flows.
 */

export type StockHealth = "in_stock" | "low_stock" | "out_of_stock";

export type InventoryErrorCode =
  | "BAD_REQUEST"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_INVARIANT";

export class InventoryServiceError extends Error {
  readonly code: InventoryErrorCode;
  readonly status: number;

  constructor(code: InventoryErrorCode, message: string, status = 400) {
    super(message);
    this.name = "InventoryServiceError";
    this.code = code;
    this.status = status;
  }
}

export interface VariantStockSnapshot {
  physicalStock: number;
  onlineAllocation: number;
  reservedStock: number;
  safetyBuffer: number;
  lowStockThreshold?: number;
}

/**
 * Single authoritative formula:
 * Available online stock = max(0, onlineAllocation - reservedStock - safetyBuffer).
 */
export function computeAvailableOnline(
  stock: Pick<
    VariantStockSnapshot,
    "onlineAllocation" | "reservedStock" | "safetyBuffer"
  >
): number {
  return Math.max(
    0,
    stock.onlineAllocation - stock.reservedStock - stock.safetyBuffer
  );
}

export function computeStockHealth(
  availableOnline: number,
  lowStockThreshold: number
): StockHealth {
  if (availableOnline <= 0) return "out_of_stock";
  if (availableOnline <= lowStockThreshold) return "low_stock";
  return "in_stock";
}

export function computeRecommendedReorderQty(params: {
  availableOnline: number;
  physicalStock: number;
  lowStockThreshold: number;
}): number {
  if (params.availableOnline > params.lowStockThreshold) return 0;
  const targetStock = Math.max(params.lowStockThreshold * 3, 6);
  return Math.max(1, targetStock - params.physicalStock);
}

function assertNonNegativeInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new InventoryServiceError(
      "INVALID_INVARIANT",
      `${label} must be a non-negative integer (received ${value}).`,
      400
    );
  }
}

export function assertStockInvariants(stock: VariantStockSnapshot): void {
  assertNonNegativeInteger(stock.physicalStock, "Physical stock");
  assertNonNegativeInteger(stock.onlineAllocation, "Online allocation");
  assertNonNegativeInteger(stock.reservedStock, "Reserved stock");
  assertNonNegativeInteger(stock.safetyBuffer, "Safety buffer");
  if (stock.lowStockThreshold !== undefined) {
    assertNonNegativeInteger(stock.lowStockThreshold, "Low-stock threshold");
  }

  if (stock.onlineAllocation > stock.physicalStock) {
    throw new InventoryServiceError(
      "INVALID_INVARIANT",
      `Online allocation (${stock.onlineAllocation}) cannot exceed physical stock (${stock.physicalStock}).`,
      400
    );
  }

  if (stock.reservedStock > stock.onlineAllocation) {
    throw new InventoryServiceError(
      "CONFLICT",
      `Online allocation (${stock.onlineAllocation}) cannot be lower than active reserved stock (${stock.reservedStock}).`,
      409
    );
  }
}
