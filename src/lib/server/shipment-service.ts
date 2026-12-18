import { eq } from "drizzle-orm";
import { schema } from "@/db";
import type { ShipmentEventJson } from "@/db/schema";
import { isSafeUrl } from "@/lib/security/sanitize";
import type { DbExecutor } from "./inventory-service";

export type ShipmentStatusValue =
  | "pending"
  | "label_created"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export interface ShipmentCreateDispatchInput {
  orderId: string;
  provider?: "manual" | "shiprocket";
  courier?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  labelUrl?: string | null;
  shipmentStatus: ShipmentStatusValue;
  eventNote: string;
  dispatchedAt?: Date | null;
  deliveredAt?: Date | null;
}

export interface ShipmentCarrierProvider {
  readonly providerName: "manual" | "shiprocket";
  validateTracking(input: {
    courier?: string | null;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
  }): { courier: string | null; trackingNumber: string | null; trackingUrl: string | null };
}

export function validateTrackingUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim() ?? "";
  if (!trimmed) return null;
  if (!isSafeUrl(trimmed)) {
    throw new Error("Tracking URL must be a valid https:// or relative path URL.");
  }
  return trimmed;
}

/**
 * Provider-independent manual shipment handler with interface compatible
 * with future Shiprocket AWB / webhook sync in Phase 15.
 */
export class ManualShipmentProvider implements ShipmentCarrierProvider {
  readonly providerName = "manual" as const;

  validateTracking(input: {
    courier?: string | null;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
  }) {
    const courier = input.courier?.trim() || null;
    const trackingNumber = input.trackingNumber?.trim() || null;
    const trackingUrl = validateTrackingUrl(input.trackingUrl);
    return { courier, trackingNumber, trackingUrl };
  }
}

const defaultShipmentProvider = new ManualShipmentProvider();

export async function upsertOrderShipmentTx(
  tx: DbExecutor,
  input: ShipmentCreateDispatchInput
): Promise<typeof schema.orderShipments.$inferSelect> {
  const validated = defaultShipmentProvider.validateTracking({
    courier: input.courier,
    trackingNumber: input.trackingNumber,
    trackingUrl: input.trackingUrl,
  });

  const now = new Date();
  const [existing] = await tx
    .select()
    .from(schema.orderShipments)
    .where(eq(schema.orderShipments.orderId, input.orderId))
    .limit(1);

  const nextEvent: ShipmentEventJson = {
    status: input.shipmentStatus,
    note: input.eventNote,
    at: now.toISOString(),
  };

  if (existing) {
    const nextEvents = [...(existing.events ?? []), nextEvent];
    const nextCourier = validated.courier ?? existing.courier;
    const nextTracking = validated.trackingNumber ?? existing.trackingNumber;
    const nextTrackingUrl = validated.trackingUrl ?? existing.trackingUrl;
    const nextLabelUrl = input.labelUrl ?? existing.labelUrl;
    const nextDispatchedAt = input.dispatchedAt ?? existing.dispatchedAt;
    const nextDeliveredAt = input.deliveredAt ?? existing.deliveredAt;

    const [updated] = await tx
      .update(schema.orderShipments)
      .set({
        provider: input.provider ?? existing.provider,
        courier: nextCourier,
        trackingNumber: nextTracking,
        trackingUrl: nextTrackingUrl,
        labelUrl: nextLabelUrl,
        shipmentStatus: input.shipmentStatus,
        events: nextEvents,
        dispatchedAt: nextDispatchedAt,
        deliveredAt: nextDeliveredAt,
        updatedAt: now,
      })
      .where(eq(schema.orderShipments.id, existing.id))
      .returning();

    await tx
      .update(schema.orders)
      .set({
        courierName: nextCourier,
        trackingNumber: nextTracking,
        updatedAt: now,
      })
      .where(eq(schema.orders.id, input.orderId));

    return updated;
  }

  const [created] = await tx
    .insert(schema.orderShipments)
    .values({
      orderId: input.orderId,
      provider: input.provider ?? "manual",
      courier: validated.courier,
      trackingNumber: validated.trackingNumber,
      trackingUrl: validated.trackingUrl,
      labelUrl: input.labelUrl ?? null,
      shipmentStatus: input.shipmentStatus,
      events: [nextEvent],
      dispatchedAt: input.dispatchedAt ?? null,
      deliveredAt: input.deliveredAt ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (validated.courier || validated.trackingNumber) {
    await tx
      .update(schema.orders)
      .set({
        courierName: validated.courier,
        trackingNumber: validated.trackingNumber,
        updatedAt: now,
      })
      .where(eq(schema.orders.id, input.orderId));
  }

  return created;
}
