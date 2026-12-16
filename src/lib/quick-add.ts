import type { Product, ProductOptionField, ProductVariant } from "@geekbase-labs/shared-types";

// The most photos a listing card swipes through; the product screen has them all.
export const MAX_CARD_IMAGES = 6;

// The photo `by` steps from `index`, wrapping round at either end.
export function stepIndex(index: number, by: number, count: number): number {
  if (count <= 0) return 0;
  return (((index + by) % count) + count) % count;
}

// Why the quick-add sheet cannot put this product in the cart straight away,
// or null when it can. A product that asks for details the shopper types or
// uploads (engraving text, a photo) is bought from its own screen, where
// those fields live.
export type QuickAddBlock = "sold-out" | "variant-sold-out" | "needs-details";

export function quickAddBlock(
  product: Pick<Product, "variants">,
  selected: ProductVariant | undefined,
  optionFields: readonly ProductOptionField[],
): QuickAddBlock | null {
  const variants = product.variants;
  if (variants.length > 0 && variants.every((v) => v.stock <= 0)) return "sold-out";
  if (selected && selected.stock <= 0) return "variant-sold-out";
  if (optionFields.length > 0) return "needs-details";
  return null;
}
