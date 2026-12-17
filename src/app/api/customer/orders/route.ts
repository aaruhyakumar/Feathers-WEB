import { desc, eq, inArray, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const db = getDb();

  // Strictly scope orders to the signed-in customer by customerId OR verified email
  const orders = await db
    .select()
    .from(schema.orders)
    .where(
      or(
        eq(schema.orders.customerId, user.id),
        sql`lower(${schema.orders.customerEmail}) = ${user.email.toLowerCase()}`
      )
    )
    .orderBy(desc(schema.orders.createdAt));

  if (orders.length === 0) {
    return NextResponse.json({ orders: [] });
  }

  const orderIds = orders.map((o) => o.id);
  const [items, returns] = await Promise.all([
    db
      .select()
      .from(schema.orderItems)
      .where(inArray(schema.orderItems.orderId, orderIds)),
    db
      .select()
      .from(schema.returnRequests)
      .where(inArray(schema.returnRequests.orderId, orderIds)),
  ]);

  const enriched = orders.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    subtotalPaise: order.subtotalPaise,
    gstPaise: order.gstPaise,
    shippingPaise: order.shippingPaise,
    discountPaise: order.discountPaise,
    totalPaise: order.totalPaise,
    billingInvoiceNumber: order.billingInvoiceNumber,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
    shippingAddress: order.shippingAddress,
    createdAt: order.createdAt.toISOString(),
    items: items
      .filter((i) => i.orderId === order.id)
      .map((i) => ({
        id: i.id,
        sku: i.sku,
        productName: i.productName,
        variantLabel: i.variantLabel,
        hsnCode: i.hsnCode,
        gstRateBps: i.gstRateBps,
        quantity: i.quantity,
        unitPricePaise: i.unitPricePaise,
        totalPaise: i.totalPaise,
        customization: i.customizationJson ?? null,
      })),
    returns: returns
      .filter((r) => r.orderId === order.id)
      .map((r) => ({
        id: r.id,
        status: r.status,
        reason: r.reason,
        refundAmountPaise: r.refundAmountPaise,
        createdAt: r.createdAt.toISOString(),
      })),
  }));

  return NextResponse.json({ orders: enriched });
}
