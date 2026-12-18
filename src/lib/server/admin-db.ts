/**
 * Server-side admin service layer with typed Drizzle queries and API DTO contracts.
 * Phase 02.1 / 02.2: Hardening & Contract Alignment
 *
 * - Transforms database rows to strict API contracts (`PaginatedResult<T>`, `Order`, `Product`, `Customer`, `VariantWithProduct`, `StockMovement`)
 * - Never selects or exposes sensitive user/auth columns (`passwordHash`, `twoFactorSecret`, `failedLoginAttempts`, `lockedUntil`, `tokenHash`)
 * - Enforces role-based cost field visibility (`canViewCost`)
 * - Enforces production environment safeguards via `getServerEnvConfig()`
 */

import { asc, desc, eq, inArray } from "drizzle-orm";
import type { OrderStatus, PaymentStatus } from "@/config/admin";
import { getDb, schema } from "@/db";
import type {
  Customer,
  Order,
  OrderItem,
  PaginatedQuery,
  PaginatedResult,
  PaymentMethod,
  Product,
  StockMovement,
  Variant,
  VariantWithProduct,
} from "@/lib/api/types";
import {
  getAdminCustomerDetail,
  listAdminCustomers,
} from "./customer-admin-service";
import { getServerEnvConfig } from "./env-config";
import { computeAvailableOnline } from "./inventory-math";
import { listInventoryVariants, listStockMovements } from "./inventory-service";
import { getAdminOrderById, listAdminOrders } from "./order-service";

type DbOrderRow = typeof schema.orders.$inferSelect;
type DbOrderItemRow = typeof schema.orderItems.$inferSelect;
type DbProductRow = typeof schema.products.$inferSelect;
type DbVariantRow = typeof schema.productVariants.$inferSelect;
type DbOrderStatus = (typeof schema.orderStatusEnum.enumValues)[number];

interface SafeCustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: Date;
}

export interface AdminDbReadOptions {
  canViewCost?: boolean;
}

function assertDbRuntimeAllowed(): void {
  const env = getServerEnvConfig();
  if (!env.databaseUrl && env.isProduction) {
    throw new Error(
      "Admin database API requires DATABASE_URL configuration in production."
    );
  }
}

function normalizePagination(query: PaginatedQuery): {
  page: number;
  pageSize: number;
  offset: number;
} {
  const page = Math.max(1, Number.isFinite(query.page) ? Math.floor(query.page) : 1);
  const pageSize = Math.min(
    150,
    Math.max(1, Number.isFinite(query.pageSize) ? Math.floor(query.pageSize) : 20)
  );
  return { page, pageSize, offset: (page - 1) * pageSize };
}

function paginateRows<T>(
  rows: T[],
  query: PaginatedQuery,
  getField: (item: T, field: string) => string | number
): PaginatedResult<T> {
  const [sortField, sortDir] = (query.sort || "").split(":");
  const sorted = sortField
    ? [...rows].sort((a, b) => {
        const av = getField(a, sortField);
        const bv = getField(b, sortField);
        const cmp =
          typeof av === "number" && typeof bv === "number"
            ? av - bv
            : String(av).localeCompare(String(bv));
        return sortDir === "asc" ? cmp : -cmp;
      })
    : rows;

  const { page, pageSize, offset } = normalizePagination(query);
  const items = sorted.slice(offset, offset + pageSize);
  const nextCursor = offset + items.length < sorted.length ? page + 1 : null;
  return { items, total: sorted.length, nextCursor };
}

function mapDbOrderStatus(status: DbOrderStatus): OrderStatus {
  return status;
}

function normalizeProductCategory(raw: string): Product["category"] {
  switch (raw) {
    case "racquets":
    case "shoes":
    case "bags":
    case "apparel":
    case "grips":
    case "accessories":
      return raw;
    default:
      return "accessories";
  }
}

function normalizeProductAttributes(
  specs: schema.ProductSpecsJson | null | undefined
): Record<string, string> {
  if (!specs) return {};
  const attrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(specs)) {
    if (k === "attributes" && v && typeof v === "object") {
      for (const [ek, ev] of Object.entries(v as Record<string, unknown>)) {
        if (ev !== undefined && ev !== null && ev !== "") {
          attrs[ek] = String(ev);
        }
      }
      continue;
    }
    if (v !== undefined && v !== null && v !== "") {
      attrs[k] = String(v);
    }
  }
  return attrs;
}

function toVariantDto(v: DbVariantRow, canViewCost: boolean): Variant {
  return {
    id: v.id,
    productId: v.productId,
    sku: v.sku,
    barcode: v.barcode ?? "",
    optionSummary: v.title,
    colour: v.colourName,
    sizeOrSpec: v.sizeLabel,
    pricePaise: v.pricePaise,
    compareAtPricePaise: v.compareAtPricePaise ?? null,
    costPricePaise: canViewCost ? v.costPricePaise : 0,
    stockQty: v.onlineAllocation,
    physicalStock: v.physicalStock,
    onlineAllocation: v.onlineAllocation,
    safetyBuffer: v.safetyBuffer,
    reservedQty: v.reservedStock,
    lowStockThreshold: v.lowStockThreshold,
    isArchived: v.isArchived,
  };
}

function toOrderItemDto(
  row: DbOrderItemRow,
  productMeta?: { productId: string; thumbnailUrl: string }
): OrderItem {
  return {
    id: row.id,
    productId: productMeta?.productId ?? "",
    variantId: row.variantId ?? "",
    sku: row.sku,
    productName: row.productName,
    variantLabel: row.variantLabel,
    thumbnailUrl: productMeta?.thumbnailUrl ?? "",
    hsnCode: row.hsnCode,
    gstRateBps: row.gstRateBps,
    quantity: row.quantity,
    unitPricePaise: row.unitPricePaise,
    gstPaise: row.gstPaise,
    totalPaise: row.totalPaise,
  };
}

function toOrderDto(dbOrder: DbOrderRow, items: OrderItem[]): Order {
  const shippingAddr = dbOrder.shippingAddress;
  const status = mapDbOrderStatus(dbOrder.status);
  const paymentStatus: PaymentStatus = dbOrder.paymentStatus;
  const paymentMethod: PaymentMethod = dbOrder.paymentMethod;
  const createdIso = dbOrder.createdAt.toISOString();
  const updatedIso = dbOrder.updatedAt.toISOString();

  return {
    id: dbOrder.id,
    orderNumber: dbOrder.orderNumber,
    customerId: dbOrder.customerId ?? "",
    customerName: dbOrder.customerName,
    customerEmail: dbOrder.customerEmail,
    customerPhone: dbOrder.customerPhone,
    city: shippingAddr?.city ?? "",
    state: shippingAddr?.state ?? "",
    pincode: shippingAddr?.pincode ?? "",
    addressLine: shippingAddr?.line1 ?? "",
    gstin: shippingAddr?.gstin ?? null,
    channel: "online",
    status,
    paymentStatus,
    paymentMethod,
    payment: {
      id: `payment-${dbOrder.id}`,
      method: paymentMethod,
      status: paymentStatus,
      gatewayRef: dbOrder.paymentGatewayRef ?? null,
      amountPaise: dbOrder.totalPaise,
      paidAt: paymentStatus === "paid" ? createdIso : null,
    },
    shipment: {
      id: `shipment-${dbOrder.id}`,
      courier: dbOrder.courierName ?? null,
      trackingNumber: dbOrder.trackingNumber ?? null,
      labelUrl: null,
      shippedAt:
        status === "shipped" || status === "delivered" ? updatedIso : null,
      deliveredAt: status === "delivered" ? updatedIso : null,
    },
    invoiceId: dbOrder.billingInvoiceNumber ? `inv-${dbOrder.id}` : null,
    invoiceNumber: dbOrder.billingInvoiceNumber ?? null,
    itemsCount: items.reduce((sum, item) => sum + item.quantity, 0),
    items,
    subtotalPaise: dbOrder.subtotalPaise,
    gstPaise: dbOrder.gstPaise,
    shippingPaise: dbOrder.shippingPaise,
    discountPaise: dbOrder.discountPaise,
    totalPaise: dbOrder.totalPaise,
    notes: dbOrder.notes ?? null,
    timeline: [
      {
        id: `tl-${dbOrder.id}`,
        status,
        actorName: "System",
        note: `Order recorded with status "${status}"`,
        createdAt: createdIso,
      },
    ],
    createdAt: createdIso,
    updatedAt: updatedIso,
  };
}

function toProductDto(
  dbProduct: DbProductRow,
  variants: DbVariantRow[],
  canViewCost: boolean
): Product {
  const activeVariants = variants.filter((v) => !v.isArchived);
  const effectiveVariants = activeVariants.length > 0 ? activeVariants : variants;
  const mappedVariants = variants.map((v) => toVariantDto(v, canViewCost));
  const totalStock = activeVariants.reduce(
    (sum, v) => sum + computeAvailableOnline(v),
    0
  );
  const anyLow = activeVariants.some((v) => {
    const avail = computeAvailableOnline(v);
    return avail > 0 && avail <= v.lowStockThreshold;
  });
  const stockHealth: Product["stockHealth"] =
    totalStock === 0 ? "out_of_stock" : anyLow ? "low_stock" : "in_stock";

  const minVariantPrice =
    effectiveVariants.length > 0
      ? Math.min(...effectiveVariants.map((v) => v.pricePaise))
      : dbProduct.pricePaise;

  return {
    id: dbProduct.id,
    slug: dbProduct.slug,
    name: dbProduct.name,
    brand: dbProduct.brand,
    series: dbProduct.series,
    category: normalizeProductCategory(dbProduct.category),
    subcategory: dbProduct.subcategory || "",
    description: dbProduct.description,
    highlights: Array.isArray(dbProduct.highlights) ? dbProduct.highlights : [],
    attributes: normalizeProductAttributes(dbProduct.specs),
    hsnCode: dbProduct.hsnCode,
    gstRateBps: dbProduct.gstRateBps,
    status: dbProduct.status,
    thumbnailUrl: dbProduct.images[0] ?? "",
    images: dbProduct.images,
    model3dUrl: dbProduct.model3dUrl ?? null,
    seoTitle: dbProduct.seoTitle ?? null,
    seoDescription: dbProduct.seoDescription ?? null,
    pricePaise: minVariantPrice,
    totalStock,
    stockHealth,
    variants: mappedVariants,
    updatedAt: dbProduct.updatedAt.toISOString(),
  };
}

function toCustomerDto(
  dbUser: SafeCustomerRow,
  stats?: {
    ordersCount: number;
    totalSpentPaise: number;
    lastOrderAt: string;
    city: string;
    state: string;
    pincode: string;
    gstin: string | null;
  }
): Customer {
  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    phone: dbUser.phone ?? "",
    city: stats?.city ?? "",
    state: stats?.state ?? "",
    pincode: stats?.pincode ?? "",
    gstin: stats?.gstin ?? null,
    ordersCount: stats?.ordersCount ?? 0,
    totalSpentPaise: stats?.totalSpentPaise ?? 0,
    notes: null,
    lastOrderAt: stats?.lastOrderAt ?? dbUser.createdAt.toISOString(),
  };
}

async function hydrateOrderItemsMap(
  orderIds: string[]
): Promise<Map<string, OrderItem[]>> {
  const map = new Map<string, OrderItem[]>();
  if (orderIds.length === 0) return map;

  const db = getDb();
  const itemRows = await db
    .select({
      item: schema.orderItems,
      productId: schema.productVariants.productId,
      images: schema.products.images,
    })
    .from(schema.orderItems)
    .leftJoin(
      schema.productVariants,
      eq(schema.orderItems.variantId, schema.productVariants.id)
    )
    .leftJoin(
      schema.products,
      eq(schema.productVariants.productId, schema.products.id)
    )
    .where(inArray(schema.orderItems.orderId, orderIds));

  for (const row of itemRows) {
    const list = map.get(row.item.orderId) ?? [];
    list.push(
      toOrderItemDto(row.item, {
        productId: row.productId ?? "",
        thumbnailUrl: row.images?.[0] ?? "",
      })
    );
    map.set(row.item.orderId, list);
  }
  return map;
}

export const adminDb = {
  orders: {
    async list(query: PaginatedQuery): Promise<PaginatedResult<Order>> {
      assertDbRuntimeAllowed();
      return listAdminOrders(query);
    },

    async getById(id: string): Promise<Order | null> {
      assertDbRuntimeAllowed();
      return getAdminOrderById(id);
    },
  },

  products: {
    async list(
      query: PaginatedQuery,
      options?: AdminDbReadOptions
    ): Promise<PaginatedResult<Product>> {
      assertDbRuntimeAllowed();
      const canViewCost = options?.canViewCost ?? false;
      const db = getDb();

      const [productRows, variantRows] = await Promise.all([
        db.select().from(schema.products).orderBy(desc(schema.products.updatedAt)),
        db.select().from(schema.productVariants).orderBy(asc(schema.productVariants.sku)),
      ]);

      const variantsByProduct = new Map<string, DbVariantRow[]>();
      for (const v of variantRows) {
        const list = variantsByProduct.get(v.productId) ?? [];
        list.push(v);
        variantsByProduct.set(v.productId, list);
      }

      const allProducts = productRows.map((p) =>
        toProductDto(p, variantsByProduct.get(p.id) ?? [], canViewCost)
      );

      const q = query.search?.trim().toLowerCase() ?? "";
      const f = query.filters ?? {};
      const filtered = allProducts.filter((p) => {
        if (f.category && f.category !== "all" && p.category !== f.category) {
          return false;
        }
        if (f.brand && f.brand !== "all" && p.brand !== f.brand) return false;
        if (f.status && f.status !== "all" && p.status !== f.status) return false;
        if (
          f.stockHealth &&
          f.stockHealth !== "all" &&
          p.stockHealth !== f.stockHealth
        ) {
          return false;
        }
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.series.toLowerCase().includes(q) ||
          p.variants.some((v) => v.sku.toLowerCase().includes(q))
        );
      });

      return paginateRows(filtered, query, (item, field) => {
        if (field === "pricePaise") return item.pricePaise;
        if (field === "totalStock") return item.totalStock;
        if (field === "name") return item.name;
        return item.updatedAt;
      });
    },

    async getById(
      id: string,
      options?: AdminDbReadOptions
    ): Promise<Product | null> {
      assertDbRuntimeAllowed();
      const canViewCost = options?.canViewCost ?? false;
      const db = getDb();
      const [record] = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, id))
        .limit(1);
      if (!record) return null;
      const variants = await db
        .select()
        .from(schema.productVariants)
        .where(eq(schema.productVariants.productId, id))
        .orderBy(asc(schema.productVariants.sku));
      return toProductDto(record, variants, canViewCost);
    },
  },

  customers: {
    async list(query: PaginatedQuery): Promise<PaginatedResult<Customer>> {
      assertDbRuntimeAllowed();
      return listAdminCustomers(query);
    },

    async getById(id: string) {
      assertDbRuntimeAllowed();
      return getAdminCustomerDetail(id);
    },
  },

  inventory: {
    async listVariants(
      query: PaginatedQuery,
      options?: AdminDbReadOptions
    ): Promise<PaginatedResult<VariantWithProduct>> {
      assertDbRuntimeAllowed();
      return listInventoryVariants(query, {
        canViewCost: options?.canViewCost ?? false,
      });
    },

    async listMovements(variantId?: string): Promise<StockMovement[]> {
      assertDbRuntimeAllowed();
      return listStockMovements({ variantId });
    },
  },
};

export type AdminDb = typeof adminDb;
