import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";
import { requireCustomerUser } from "@/lib/customerAuth";
import { assertSameOrigin, getClientIp } from "@/lib/server/admin-gateway";
import {
  priceCheckoutItems,
  validateAddressSnapshot,
  CheckoutServiceError,
} from "@/lib/server/checkout-service";
import { AUTH_RATE_LIMITS, getRateLimiter } from "@/lib/server/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

const AddressOptionalSchema = z.object({
  fullName: z.string().trim().min(2),
  phone: z.string().trim().min(8).max(20),
  line1: z.string().trim().min(4),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  pincode: z.string().trim().min(1),
  gstin: z.string().trim().optional(),
});

const ValidateCheckoutSchema = z.object({
  couponCode: z.string().trim().optional(),
  paymentMethod: z.enum(["upi", "netbanking", "card", "cod"]).optional(),
  pincode: z.string().trim().optional(),
  shippingAddressId: z.string().uuid().optional(),
  billingAddressId: z.string().uuid().optional(),
  billingSameAsShipping: z.boolean().optional(),
  shippingAddress: AddressOptionalSchema.optional(),
  billingAddress: AddressOptionalSchema.optional(),
  expectedTotalPaise: z.number().int().nonnegative().optional(),
  items: z
    .array(
      z.object({
        sku: z.string().trim().optional(),
        slug: z.string().trim().optional(),
        colour: z.string().trim().optional(),
        size: z.string().trim().optional(),
        quantity: z.number().int().min(1).max(20),
        unitPriceSnapshotPaise: z.number().int().nonnegative().optional(),
        stringing: z
          .object({
            mode: z.enum(["standard", "custom"]),
            stringSlug: z.string().trim().optional(),
            tensionLbs: z.number().int().min(16).max(35).optional(),
          })
          .optional(),
        kitContext: z
          .object({
            kitId: z.string().trim().optional(),
            slot: z.string().trim().optional(),
            kitName: z.string().trim().optional(),
          })
          .optional(),
      })
    )
    .min(1),
});

export async function POST(request: NextRequest) {
  const csrfErr = assertSameOrigin(request);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(request);
  const limitRes = await getRateLimiter().checkLimit(
    `checkout-validate:${ip}`,
    AUTH_RATE_LIMITS.checkoutAttempt.limit,
    AUTH_RATE_LIMITS.checkoutAttempt.windowMs
  );
  if (!limitRes.allowed) {
    return NextResponse.json(
      { error: "Too many checkout validation requests. Please wait a moment." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = ValidateCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid validation request." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  await ensureDbReady();
  const db = getDb();
  const sessionCustomer = await requireCustomerUser().catch(() => null);
  const data = parsed.data;

  const addressIssues: string[] = [];
  let effectivePincode = data.pincode?.trim() ?? "";

  try {
    if (data.shippingAddressId) {
      if (!sessionCustomer) {
        return NextResponse.json(
          { error: "Sign in required for saved address." },
          { status: 401, headers: NO_STORE_HEADERS }
        );
      }
      const [owned] = await db
        .select()
        .from(schema.customerAddresses)
        .where(
          and(
            eq(schema.customerAddresses.id, data.shippingAddressId),
            eq(schema.customerAddresses.userId, sessionCustomer.id)
          )
        )
        .limit(1);
      if (!owned) {
        return NextResponse.json(
          { error: "Shipping address not found on your account." },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }
      effectivePincode = validateAddressSnapshot(owned, "Shipping").pincode;
    } else if (data.shippingAddress) {
      effectivePincode = validateAddressSnapshot(
        data.shippingAddress,
        "Shipping"
      ).pincode;
    }

    if (data.billingSameAsShipping === false) {
      if (data.billingAddressId) {
        if (!sessionCustomer) {
          return NextResponse.json(
            { error: "Sign in required for saved billing address." },
            { status: 401, headers: NO_STORE_HEADERS }
          );
        }
        const [owned] = await db
          .select()
          .from(schema.customerAddresses)
          .where(
            and(
              eq(schema.customerAddresses.id, data.billingAddressId),
              eq(schema.customerAddresses.userId, sessionCustomer.id)
            )
          )
          .limit(1);
        if (!owned) {
          return NextResponse.json(
            { error: "Billing address not found on your account." },
            { status: 404, headers: NO_STORE_HEADERS }
          );
        }
        validateAddressSnapshot(owned, "Billing");
      } else if (data.billingAddress) {
        validateAddressSnapshot(data.billingAddress, "Billing");
      }
    }
  } catch (err) {
    if (err instanceof CheckoutServiceError) {
      addressIssues.push(err.message);
    } else {
      throw err;
    }
  }

  const priced = await priceCheckoutItems({
    items: data.items,
    couponCode: data.couponCode,
    pincode: effectivePincode || undefined,
    paymentMethod: data.paymentMethod,
  });

  const issues = Array.from(new Set([...addressIssues, ...priced.issues]));
  const totalChanged =
    typeof data.expectedTotalPaise === "number" &&
    data.expectedTotalPaise !== priced.totalPaise;

  return NextResponse.json(
    {
      valid: issues.length === 0 && priced.valid,
      issues,
      priceChanges: priced.priceChanges,
      totalChanged,
      requiresConfirmation: priced.priceChanges.length > 0 || totalChanged,
      summary: {
        itemCount: priced.itemCount,
        grossItemsTotalPaise: priced.grossItemsTotalPaise,
        mrpTotalPaise: priced.mrpTotalPaise,
        mrpSavingsPaise: priced.mrpSavingsPaise,
        subtotalExclGstPaise: priced.subtotalExclGstPaise,
        gstPaise: priced.gstPaise,
        discountPaise: priced.discountPaise,
        couponCode: priced.couponCode,
        couponDescription: priced.couponDescription,
        couponError: priced.couponError,
        shippingPaise: priced.shippingPaise,
        freeShippingThresholdPaise: priced.freeShippingThresholdPaise,
        remainingForFreeShippingPaise: priced.remainingForFreeShippingPaise,
        totalPaise: priced.totalPaise,
        codEnabled: priced.codEnabled,
        codMaxOrderPaise: priced.codMaxOrderPaise,
        codEligibleForPincode: priced.codEligibleForPincode,
        codEligibleForOrder: priced.codEligibleForOrder,
        codUnavailableReason: priced.codUnavailableReason,
        reservationMinutes: priced.reservationMinutes,
      },
      lines: priced.resolvedLines.map((l) => ({
        sku: l.variant.sku,
        slug: l.product.slug,
        productName: l.product.name,
        variantTitle: l.variant.title,
        quantity: l.quantity,
        unitPricePaise: l.unitPricePaise,
        unitMrpPaise: l.unitMrpPaise,
        lineTotalPaise: l.lineTotalPaise,
        lineSavingsPaise: l.lineSavingsPaise,
        lineGstPaise: l.lineGstPaise,
        availableOnline: l.availableOnline,
        inStock: l.inStock,
        priceChanged: l.priceChanged,
        previousUnitPricePaise: l.previousUnitPricePaise,
        issue: l.issue,
      })),
    },
    { headers: NO_STORE_HEADERS }
  );
}
