import { getDb, schema } from "@/db";

type AppDb = ReturnType<typeof getDb>;
type NotificationExecutor =
  | AppDb
  | Parameters<Parameters<AppDb["transaction"]>[0]>[0];

export async function queueNotification(
  params: {
    orderId?: string | null;
    channel: "email" | "sms" | "whatsapp";
    recipient: string;
    eventType: string;
    subject: string;
    body: string;
    dedupeKey?: string | null;
  },
  executor?: NotificationExecutor
): Promise<{ inserted: boolean }> {
  const db = executor ?? getDb();
  const inserted = await db
    .insert(schema.notifications)
    .values({
      orderId: params.orderId ?? null,
      channel: params.channel,
      recipient: params.recipient,
      eventType: params.eventType,
      subject: params.subject,
      body: params.body,
      dedupeKey: params.dedupeKey ?? null,
      status: "queued",
    })
    .onConflictDoNothing()
    .returning({ id: schema.notifications.id });

  return { inserted: inserted.length > 0 };
}
