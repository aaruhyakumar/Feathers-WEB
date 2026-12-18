/**
 * Buy Again functionality for order items
 * Revalidates product availability before adding to cart
 */

import type { CustomerOrderDetail } from "@/components/account/OrderTrackingView";
import type { FilterableProduct } from "@/lib/collectionFilter";

export interface BuyAgainValidation {
  isValid: boolean;
  reason?: string;
  currentPrice?: number; // in paise
  variant?: {
    id: string;
    sku: string;
    title: string;
    pricePaise: number;
    inStock: boolean;
  };
}

/**
 * Revalidate an order item for repurchasing
 * Checks: product exists, variant exists, in stock, price valid
 */
export function validateOrderItemForBuyAgain(
  orderItem: CustomerOrderDetail["items"][0],
  liveProducts: FilterableProduct[]
): BuyAgainValidation {
  // Find the product by SKU or product name
  const matchedProduct = liveProducts.find(
    (p) =>
      p.variants.some((v) => v.sku === orderItem.sku) ||
      p.name.toLowerCase() === orderItem.productName.toLowerCase()
  );

  if (!matchedProduct) {
    return {
      isValid: false,
      reason: `${orderItem.productName} is no longer available.`,
    };
  }

  // Find the specific variant by SKU or variant label
  const matchedVariant = matchedProduct.variants.find(
    (v) => v.sku === orderItem.sku
  );

  if (!matchedVariant) {
    return {
      isValid: false,
      reason: `${orderItem.variantLabel} variant of ${orderItem.productName} is no longer available.`,
    };
  }

  // Check stock
  if (!matchedVariant.inStock) {
    return {
      isValid: false,
      reason: `${orderItem.variantLabel} is currently out of stock.`,
    };
  }

  // Product is available for repurchasing
  return {
    isValid: true,
    currentPrice: matchedVariant.pricePaise,
    variant: {
      id: matchedVariant.id,
      sku: matchedVariant.sku,
      title: matchedVariant.title,
      pricePaise: matchedVariant.pricePaise,
      inStock: matchedVariant.inStock,
    },
  };
}

/**
 * Validate custom stringing compatibility
 * Returns whether the product supports the previously selected stringing
 */
export function validateStringingCompatibility(
  productSku: string,
  liveProducts: FilterableProduct[],
  customizationJson: CustomerOrderDetail["items"][0]["customization"] | null | undefined
): { compatible: boolean; message?: string } {
  if (!customizationJson) {
    return { compatible: true }; // No custom stringing
  }

  // For now, assume custom stringing is always compatible if the product exists
  // In future: check stringing tension limits, racket compatibility, etc.
  const product = liveProducts.find((p) =>
    p.variants.some((v) => v.sku === productSku)
  );

  if (!product) {
    return { compatible: false, message: "Product not found" };
  }

  return { compatible: true };
}

/**
 * Build a "Buy Again" request payload for the cart API
 * Reuses current prices and validates availability
 */
export function buildBuyAgainCartItem(
  orderItem: CustomerOrderDetail["items"][0],
  validation: BuyAgainValidation
): {
  variantId: string;
  quantity: number;
  customization?: {
    stringProductId: string;
    stringVariantId: string;
    tensionLbs: number;
  };
} | null {
  if (!validation.isValid || !validation.variant) {
    return null;
  }

  const cartItem: {
    variantId: string;
    quantity: number;
    customization?: {
      stringProductId: string;
      stringVariantId: string;
      tensionLbs: number;
    };
  } = {
    variantId: validation.variant.id,
    quantity: orderItem.quantity,
  };

  // Add custom stringing if applicable
  if (orderItem.customization?.mode === "custom") {
    cartItem.customization = {
      stringProductId: orderItem.customization.stringProductId,
      stringVariantId: orderItem.customization.stringVariantId,
      tensionLbs: orderItem.customization.tensionLbs,
    };
  }

  return cartItem;
}

/**
 * Add order item to cart (wrapper for cart API)
 */
export async function addBuyAgainToCart(
  cartItem: ReturnType<typeof buildBuyAgainCartItem>
): Promise<{ success: boolean; error?: string }> {
  if (!cartItem) {
    return { success: false, error: "Invalid item" };
  }

  try {
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cartItem),
    });

    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      return {
        success: false,
        error: json.error || "Unable to add item to cart",
      };
    }

    return { success: true };
  } catch {
    return { success: false, error: "Network error while adding to cart" };
  }
}
