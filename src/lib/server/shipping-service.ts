import type { schema } from "@/db";

export const INDIAN_PINCODE_RE = /^[1-9]\d{5}$/;

export function isValidIndianPincode(pincode: string): boolean {
  return INDIAN_PINCODE_RE.test(pincode.trim());
}

export function normalizeIndianPhone(raw: string): string {
  const compact = raw.trim().replace(/[\s()-]/g, "");
  if (compact.startsWith("+91")) return compact.slice(3);
  if (compact.startsWith("91") && compact.length === 12) return compact.slice(2);
  if (compact.startsWith("0") && compact.length === 11) return compact.slice(1);
  return compact;
}

export function isValidIndianPhone(raw: string): boolean {
  const normalized = normalizeIndianPhone(raw);
  return /^[6-9]\d{9}$/.test(normalized);
}

export interface ShippingQuoteInput {
  pincode?: string;
  itemsCount: number;
  subtotalAfterDiscountPaise: number;
  paymentMethod?: "upi" | "netbanking" | "card" | "cod";
  settings?: typeof schema.storeSettings.$inferSelect | null;
}

export interface ShippingQuote {
  provider: "store_settings" | "shiprocket";
  serviceable: boolean;
  serviceabilityReason?: string;
  shippingPaise: number;
  freeShippingThresholdPaise: number;
  defaultShippingPaise: number;
  remainingForFreeShippingPaise: number;
  codEnabled: boolean;
  codMaxOrderPaise: number;
  codEligibleForPincode: boolean;
  codEligibleForOrder: boolean;
  codUnavailableReason?: string;
  estimatedDays: string | null;
}

/**
 * Provider-independent shipping & COD eligibility calculator.
 * Prepared for future Shiprocket serviceability/rate provider swap without
 * fabricating external courier API quotes in local/unconfigured environments.
 */
export interface ShippingRateProvider {
  quote(input: ShippingQuoteInput): Promise<ShippingQuote>;
}

export class StoreSettingsShippingProvider implements ShippingRateProvider {
  async quote(input: ShippingQuoteInput): Promise<ShippingQuote> {
    const settings = input.settings ?? null;
    const pincode = input.pincode?.trim() ?? "";

    const freeShippingThresholdPaise =
      settings?.freeShippingThresholdPaise ?? 499900;
    const defaultShippingPaise = settings?.defaultShippingPaise ?? 14900;
    const codEnabled = settings?.codEnabled ?? true;
    const codMaxOrderPaise = settings?.codMaxOrderPaise ?? 1500000;
    const allowedPins = settings?.codAllowedPincodes ?? [];

    const pincodeValid = !pincode || isValidIndianPincode(pincode);
    if (!pincodeValid) {
      return {
        provider: "store_settings",
        serviceable: false,
        serviceabilityReason: "Enter a valid 6-digit Indian PIN code.",
        shippingPaise: input.itemsCount > 0 ? defaultShippingPaise : 0,
        freeShippingThresholdPaise,
        defaultShippingPaise,
        remainingForFreeShippingPaise: Math.max(
          0,
          freeShippingThresholdPaise - input.subtotalAfterDiscountPaise
        ),
        codEnabled,
        codMaxOrderPaise,
        codEligibleForPincode: false,
        codEligibleForOrder: false,
        codUnavailableReason: "Valid 6-digit PIN code required.",
        estimatedDays: null,
      };
    }

    const subtotalAfterDiscount = Math.max(0, input.subtotalAfterDiscountPaise);
    const shippingPaise =
      input.itemsCount === 0
        ? 0
        : subtotalAfterDiscount >= freeShippingThresholdPaise
        ? 0
        : defaultShippingPaise;

    const remainingForFreeShippingPaise = Math.max(
      0,
      freeShippingThresholdPaise - subtotalAfterDiscount
    );

    const normalizedAllowedPins = allowedPins
      .map((p) => p.trim())
      .filter(Boolean);
    const codEligibleForPincode =
      codEnabled &&
      (!pincode ||
        normalizedAllowedPins.length === 0 ||
        normalizedAllowedPins.some((pinOrPrefix) => pincode.startsWith(pinOrPrefix)));

    const grandTotalPaise = subtotalAfterDiscount + shippingPaise;
    const withinCodCap =
      codMaxOrderPaise <= 0 || grandTotalPaise <= codMaxOrderPaise;
    const codEligibleForOrder = codEligibleForPincode && withinCodCap;

    let codUnavailableReason: string | undefined;
    if (!codEnabled) {
      codUnavailableReason =
        "Cash on Delivery is currently disabled by store policy.";
    } else if (!codEligibleForPincode) {
      codUnavailableReason = `Cash on Delivery is not available for PIN ${pincode}.`;
    } else if (!withinCodCap) {
      codUnavailableReason = `COD orders are capped at ₹${Math.round(
        codMaxOrderPaise / 100
      ).toLocaleString("en-IN")}. Please use UPI, Card, or Net Banking.`;
    }

    return {
      provider: "store_settings",
      serviceable: true,
      shippingPaise,
      freeShippingThresholdPaise,
      defaultShippingPaise,
      remainingForFreeShippingPaise,
      codEnabled,
      codMaxOrderPaise,
      codEligibleForPincode,
      codEligibleForOrder,
      codUnavailableReason,
      estimatedDays: null,
    };
  }
}

const defaultShippingProvider: ShippingRateProvider =
  new StoreSettingsShippingProvider();

export async function calculateShippingQuote(
  input: ShippingQuoteInput
): Promise<ShippingQuote> {
  return defaultShippingProvider.quote(input);
}
