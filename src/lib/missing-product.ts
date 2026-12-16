import type { QueryClient } from "@tanstack/react-query";
import type { Category } from "@geekbase-labs/shared-types";

// A product the shopper tapped is almost always already in memory: the list,
// rail, wishlist or bag that showed its card is still in the query cache.
// When the product itself then comes back missing (deleted or switched off
// since), that cached copy still knows which category it sat in, so the
// "no longer available" screen can offer that shelf instead of a dead end.

type Candidate = { slug?: unknown; categoryId?: unknown };

const MAX_DEPTH = 5;

function findIn(value: unknown, slug: string, depth: number): string | null {
  if (!value || typeof value !== "object" || depth > MAX_DEPTH) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findIn(item, slug, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const candidate = value as Candidate;
  if (candidate.slug === slug && typeof candidate.categoryId === "string") {
    return candidate.categoryId;
  }
  for (const child of Object.values(value)) {
    if (child && typeof child === "object") {
      const found = findIn(child, slug, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

export function cachedCategoryIdForSlug(queryClient: QueryClient, slug: string): string | null {
  for (const [, data] of queryClient.getQueriesData({})) {
    const found = findIn(data, slug, 0);
    if (found) return found;
  }
  return null;
}

export function categoryById(
  categories: readonly Category[] | undefined,
  id: string | null,
): Category | null {
  if (!id || !categories) return null;
  return categories.find((c) => c.id === id) ?? null;
}
