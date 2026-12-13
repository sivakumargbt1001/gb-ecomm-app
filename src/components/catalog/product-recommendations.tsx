import { ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";

import { ProductCard } from "./product-card";
import { fetchRecommendations } from "../../lib/recommendation-api";
import { recommendationSection } from "../../lib/recommendations";

export function ProductRecommendations({
  productId,
  title = "You may also like",
}: {
  productId: string;
  // The bag calls the same ranking "Items you may have missed".
  title?: string;
}) {
  const query = useQuery({
    queryKey: ["recommendations", productId, 8],
    queryFn: () => fetchRecommendations(productId, 8),
    enabled: Boolean(productId),
  });

  const state = recommendationSection({
    isLoading: query.isLoading,
    isError: query.isError,
    items: query.data,
  });
  if (state === "hidden") return null;

  return (
    <View
      testID="product-recommendations"
      className="gap-4 border-t border-neutral-200 pt-6"
    >
      <Text className="text-lg font-semibold text-neutral-900">
        {title}
      </Text>
      {/* Horizontal on a phone: four cards down the page would push the reviews
          section out of reach. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12 }}
      >
        {query.data!.map((product) => (
          <ProductCard key={product.id} product={product} className="w-40" />
        ))}
      </ScrollView>
    </View>
  );
}
