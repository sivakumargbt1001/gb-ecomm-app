import { initialVariant, type Product } from "@geekbase-labs/shared-types";

// The matching set: the jewellery or other items the back office picked to go
// with a product. Kept pure, like `recommendationSection`, because this repo
// has no React renderer, so the rules are only testable outside a component.

type MatchItem = Pick<Product, "id" | "priceInPaise" | "variants">;

// The SKUs a shopper can pick from: only those in stock.
export function buyableVariants(product: Pick<Product, "variants">) {
  return product.variants.filter((v) => v.stock > 0);
}

// Each item opens on the same SKU its product screen would.
export function openingChoices(products: MatchItem[]): Record<string, string> {
  const choices: Record<string, string> = {};
  for (const p of products) {
    const opening = initialVariant(p.variants);
    if (opening) choices[p.id] = opening.id;
  }
  return choices;
}

export function matchPrice(product: MatchItem, variantId: string | undefined): number {
  return product.variants.find((v) => v.id === variantId)?.priceInPaise ?? product.priceInPaise;
}

export function matchingTotal(
  products: MatchItem[],
  ticked: ReadonlySet<string>,
  choices: Record<string, string>,
): number {
  return products
    .filter((p) => ticked.has(p.id))
    .reduce((sum, p) => sum + matchPrice(p, choices[p.id]), 0);
}

export function matchingButtonLabel(
  count: number,
  totalLabel: string,
  adding: boolean,
): string {
  if (adding) return "Adding...";
  if (count === 0) return "Tick items to add";
  return `Add ${count} ${count === 1 ? "item" : "items"} to bag · ${totalLabel}`;
}
