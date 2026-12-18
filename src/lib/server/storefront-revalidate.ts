import { revalidatePath } from "next/cache";

export function revalidateStorefrontCatalogue(slugs: string[] = []): void {
  try {
    revalidatePath("/");
    revalidatePath("/search");
    revalidatePath("/racket-finder");
    revalidatePath("/court-kit-builder");
    revalidatePath("/studio");
    revalidatePath("/wishlist");
    revalidatePath("/collections/[slug]", "page");
    revalidatePath("/products/[slug]", "page");
    for (const slug of slugs) {
      if (slug) revalidatePath(`/products/${slug}`);
    }
  } catch {
    // No-op when invoked outside a Next.js request/cache context
  }
}
