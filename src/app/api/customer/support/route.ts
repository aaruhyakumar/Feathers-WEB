import { desc, eq, or, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin } from "@/lib/server/admin-gateway";

const TicketSchema = z.object({
  orderNumber: z.string().trim().max(40).optional().nullable(),
  topic: z.enum([
    "order_help",
    "return_exchange",
    "warranty",
    "damaged_incorrect",
    "product_enquiry",
  ]),
  subject: z.string().trim().min(3, "Enter a brief subject").max(120),
  message: z.string().trim().min(10, "Describe your enquiry in at least 10 characters").max(1000),
});

export async function GET() {
  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureDbReady();
  const db = getDb();

  const tickets = await db
    .select()
    .from(schema.customerSupportTickets)
    .where(
      or(
        eq(schema.customerSupportTickets.userId, user.id),
        sql`lower(${schema.customerSupportTickets.customerEmail}) = ${user.email.toLowerCase()}`
      )
    )
    .orderBy(desc(schema.customerSupportTickets.createdAt));

  return NextResponse.json({
    tickets: tickets.map((t) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
  });
}

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const user = await requireCustomerUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = TicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid support request." },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();

  const [created] = await db
    .insert(schema.customerSupportTickets)
    .values({
      userId: user.id,
      customerEmail: user.email,
      orderNumber: parsed.data.orderNumber?.trim().toUpperCase() || null,
      topic: parsed.data.topic,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: "open",
    })
    .returning();

  return NextResponse.json(
    {
      ticket: {
        ...created,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
