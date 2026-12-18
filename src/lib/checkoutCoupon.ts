import type { BagItemInput } from "@/providers/MotionProvider";

export const CHECKOUT_COUPON_STORAGE_KEY = "feathers_applied_coupon_v1";

export interface StoredAppliedCoupon {
  code: string;
  discountPaise: number;
  description?: string;
}

/**
 * Reads a previously applied coupon from sessionStorage on the client.
 */
export function readStoredCoupon(): StoredAppliedCoupon | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CHECKOUT_COUPON_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAppliedCoupon>;
    if (!parsed || typeof parsed.code !== "string" || !parsed.code.trim()) {
      return null;
    }
    return {
      code: parsed.code.trim().toUpperCase(),
      discountPaise:
        typeof parsed.discountPaise === "number" && parsed.discountPaise >= 0
          ? parsed.discountPaise
          : 0,
      ...(typeof parsed.description === "string"
        ? { description: parsed.description }
        : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Persists or clears the active coupon code in sessionStorage so it carries
 * seamlessly between /cart and /checkout.
 */
export function writeStoredCoupon(coupon: StoredAppliedCoupon | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!coupon) {
      window.sessionStorage.removeItem(CHECKOUT_COUPON_STORAGE_KEY);
      return;
    }
    window.sessionStorage.setItem(
      CHECKOUT_COUPON_STORAGE_KEY,
      JSON.stringify(coupon)
    );
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

/**
 * Revalidates a coupon code against the live /api/coupons/validate endpoint.
 */
export async function validateCouponWithServer(
  code: string,
  bagItems: BagItemInput[],
  signal?: AbortSignal
): Promise<
  | { valid: true; coupon: StoredAppliedCoupon }
  | { valid: false; error: string }
> {
  const clean = code.trim();
  if (!clean || bagItems.length === 0) {
    return { valid: false, error: "Enter a coupon code." };
  }

  const res = await fetch("/api/coupons/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      code: clean,
      items: bagItems.map((i) => ({
        slug: i.slug,
        sku: i.sku,
        quantity: i.quantity,
        ...(i.stringing
          ? {
              stringing: {
                mode: i.stringing.mode,
                stringSlug: i.stringing.stringSlug,
                stringSku: i.stringing.stringSku,
              },
            }
          : {}),
      })),
    }),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.valid) {
    return {
      valid: false,
      error: json?.error || "Coupon code could not be applied.",
    };
  }

  return {
    valid: true,
    coupon: {
      code: String(json.code),
      discountPaise: Number(json.discountPaise) || 0,
      description:
        typeof json.description === "string" ? json.description : undefined,
    },
  };
}
