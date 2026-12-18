import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { revalidateCartItems } from "@/lib/server/cart";

const RevalidateSchema = z.object({
  items: z
    .array(
      z.object({
        slug: z.string().trim().min(1),
        variantId: z.string().trim().optional(),
        sku: z.string().trim().optional(),
        colour: z.string().trim().optional(),
        size: z.string().trim().optional(),
        quantity: z.number().int().min(1).max(20),
        clientPriceInr: z.number().nonnegative().optional(),
        stringing: z
          .object({
            mode: z.enum(["standard", "custom"]),
            stringSlug: z.string().trim().optional(),
            stringVariantId: z.string().trim().optional(),
            stringSku: z.string().trim().optional(),
            stringName: z.string().trim().optional(),
            stringGauge: z.string().trim().optional(),
            stringPrice: z.number().nonnegative().optional(),
            tensionLbs: z.number().int().min(10).max(40).nullable().optional(),
            serviceCharge: z.number().nonnegative().nullable().optional(),
          })
          .nullable()
          .optional(),
      })
    )
    .max(50),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = RevalidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid shopping bag payload" },
      { status: 400 }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const summary = await revalidateCartItems(db, parsed.data.items);
  return NextResponse.json(summary);
}
