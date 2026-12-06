import { ScrollView, Text, View } from "react-native";
import { useQueries, useQuery } from "@tanstack/react-query";
import type { Product } from "@geekbase-labs/shared-types";

import { fetchCategories, fetchProducts } from "../../lib/catalog-api";
import { usePreferences } from "../../lib/use-preferences";
import { ProductCard } from "../catalog/product-card";

const PER_CATEGORY = 6;
const CATEGORIES_USED = 3;
const MAX_CARDS = 10;

// Takes one product from each picked category in turn, so a shopper who chose
// three interests sees all three near the front of the row.
export function interleave(lists: Product[][], limit: number): Product[] {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (let i = 0; out.length < limit && lists.some((list) => i < list.length); i += 1) {
    for (const list of lists) {
      const product = list[i];
      if (product && !seen.has(product.id) && out.length < limit) {
        seen.add(product.id);
        out.push(product);
      }
    }
  }
  return out;
}

// The home page's first row for a signed-in shopper who picked interests.
export function PickedForYou() {
  const preferences = usePreferences();
  const categories = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const ids = preferences.data?.interestCategoryIds ?? [];
  const slugs = ids
    .map((id) => categories.data?.find((category) => category.id === id)?.slug)
    .filter((slug): slug is string => Boolean(slug))
    .slice(0, CATEGORIES_USED);

  const results = useQueries({
    queries: slugs.map((slug) => ({
      queryKey: ["picked-for-you", slug],
      queryFn: () => fetchProducts({ categorySlug: slug, pageSize: PER_CATEGORY, sort: "relevance" }),
      staleTime: 5 * 60 * 1000,
    })),
  });

  const products = interleave(
    results.map((result) => result.data?.items ?? []),
    MAX_CARDS,
  );
  if (products.length === 0) return null;

  return (
    <View testID="picked-for-you" className="mb-4 gap-3">
      <Text className="text-lg font-extrabold text-[#14213d]">Picked for you</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12 }}
      >
        {products.map((product) => (
          <ProductCard key={product.id} product={product} className="w-40" />
        ))}
      </ScrollView>
    </View>
  );
}
