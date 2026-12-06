import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import { initialVariant, type Product } from "@geekbase-labs/shared-types";

const KEY = "recently_viewed";
export const RECENTLY_VIEWED_MAX = 8;

// A small snapshot is enough to draw a card, so the strip needs no request.
// Only on this device; the store never sees it.
export type RecentProduct = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  priceInPaise: number;
  mrpInPaise: number | null;
};

export function pushRecentProduct(list: RecentProduct[], item: RecentProduct): RecentProduct[] {
  return [item, ...list.filter((p) => p.id !== item.id)].slice(0, RECENTLY_VIEWED_MAX);
}

function isRecent(value: unknown): value is RecentProduct {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.slug === "string" &&
    typeof v.name === "string" &&
    typeof v.priceInPaise === "number"
  );
}

export async function loadRecentlyViewed(): Promise<RecentProduct[]> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isRecent) : [];
  } catch {
    return [];
  }
}

export async function rememberProduct(product: Product): Promise<void> {
  try {
    const opening = initialVariant(product.variants);
    const item: RecentProduct = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0]?.url ?? null,
      priceInPaise: opening?.priceInPaise ?? product.priceInPaise,
      mrpInPaise: opening?.mrpInPaise ?? null,
    };
    const next = pushRecentProduct(await loadRecentlyViewed(), item);
    await SecureStore.setItemAsync(KEY, JSON.stringify(next));
  } catch {
    // The strip is a nicety; losing it must never disturb the product screen.
  }
}

// Call above any early return; it files the product once it has loaded.
export function useRecordRecentlyViewed(product: Product | undefined): void {
  const id = product?.id;
  useEffect(() => {
    if (product) void rememberProduct(product);
    // Keyed on the id: a refetch of the same product is not another visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
}
