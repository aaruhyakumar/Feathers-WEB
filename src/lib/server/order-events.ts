import { getDb, schema } from "@/db";

export type DbTxOrDb =
  | ReturnType<typeof getDb>
  | Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export async function recordOrderEventTx(
  tx: DbTxOrDb,
  params: {
    orderId: string;
    eventType: string;
    previousStatus?: string | null;
    newStatus?: string | null;
    customerVisible: boolean;
    actorUserId?: string | null;
    actorName: string;
    note: string;
    referenceId?: string | null;
    metadata?: Record<string, unknown> | null;
  }
): Promise<void> {
  await tx.insert(schema.orderEvents).values({
    orderId: params.orderId,
    eventType: params.eventType,
    previousStatus: params.previousStatus ?? null,
    newStatus: params.newStatus ?? null,
    customerVisible: params.customerVisible,
    actorUserId: params.actorUserId ?? null,
    actorName: params.actorName,
    note: params.note,
    referenceId: params.referenceId ?? null,
    metadata: params.metadata ?? null,
  });
}
