import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Product } from "@geekbase-labs/shared-types";

import { ProductCard } from "./product-card";
import { fetchCategories, fetchProducts } from "../../lib/catalog-api";
import { useCatalogFilterStore } from "../../lib/catalog-filter-store";
import { cachedCategoryIdForSlug, categoryById } from "../../lib/missing-product";
import { fetchTrending } from "../../lib/recommendation-api";
import { useSiteTheme } from "../../lib/site-theme-context";

const RAIL_SIZE = 8;

const COPY = {
  product: {
    title: "This product is no longer available",
    message: "It may have sold out for good or been taken down by the seller.",
  },
  page: {
    title: "We couldn't find that page",
    message: "The link may be old or mistyped.",
  },
} as const;

// What a product that has gone (deleted or switched off since its card was
// shown) opens on, instead of a bare "not found": the shelf it sat on, a way
// to search, and that shelf's products, falling back to what is trending.
// The same idea as the website's not-found page.
export function ProductUnavailable({
  slug,
  kind = "product",
}: {
  slug?: string;
  kind?: keyof typeof COPY;
}) {
  const theme = useSiteTheme();
  const queryClient = useQueryClient();
  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const category = categoryById(
    categoriesQuery.data,
    slug ? cachedCategoryIdForSlug(queryClient, slug) : null,
  );
  const copy = COPY[kind];

  const shopShelf = () => {
    useCatalogFilterStore.getState().setCategorySlug(category?.slug);
    router.replace("/(tabs)");
  };

  return (
    <ScrollView
      testID="product-unavailable"
      className="flex-1 bg-white"
      contentContainerStyle={{ padding: 24, gap: 32 }}
    >
      <View className="items-center gap-3 pt-6">
        <Text className="text-center text-xl font-semibold text-neutral-900">{copy.title}</Text>
        <Text className="text-center text-neutral-500">{copy.message}</Text>
        <Pressable
          testID="product-unavailable-shop"
          accessibilityRole="button"
          onPress={shopShelf}
          className="mt-2 h-11 items-center justify-center rounded-lg px-6"
          style={{ backgroundColor: theme.colors.accent }}
        >
          <Text className="font-semibold text-white">
            {category ? `Shop more in ${category.name}` : "Continue shopping"}
          </Text>
        </Pressable>
        <Pressable
          testID="product-unavailable-search"
          accessibilityRole="button"
          onPress={() => router.push("/search")}
          className="h-11 items-center justify-center rounded-lg border border-neutral-300 px-6"
        >
          <Text className="font-semibold text-neutral-900">Search products</Text>
        </Pressable>
      </View>

      <SuggestionRail
        categorySlug={category?.slug ?? null}
        categoryName={category?.name ?? null}
        ready={!slug || !categoriesQuery.isLoading}
      />
    </ScrollView>
  );
}

function SuggestionRail({
  categorySlug,
  categoryName,
  ready,
}: {
  categorySlug: string | null;
  categoryName: string | null;
  ready: boolean;
}) {
  const query = useQuery({
    queryKey: ["product-unavailable-suggestions", categorySlug],
    enabled: ready,
    queryFn: async (): Promise<{ fromCategory: boolean; items: Product[] }> => {
      if (categorySlug) {
        const result = await fetchProducts({
          categorySlug,
          pageSize: RAIL_SIZE,
          inStock: true,
          sort: "relevance",
        }).catch(() => null);
        if (result && result.items.length > 0) return { fromCategory: true, items: result.items };
      }
      const trending = await fetchTrending(RAIL_SIZE).catch((): Product[] => []);
      return { fromCategory: false, items: trending };
    },
  });
  const items = query.data?.items ?? [];
  if (items.length === 0) return null;

  return (
    <View testID="product-unavailable-suggestions" className="gap-4">
      <Text className="text-lg font-semibold text-neutral-900">
        {query.data?.fromCategory && categoryName ? `More in ${categoryName}` : "Trending now"}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
        {items.map((product) => (
          <ProductCard key={product.id} product={product} className="w-40" />
        ))}
      </ScrollView>
    </View>
  );
}
