import { Text, View } from "react-native";
import type { Product } from "@geekbase-labs/shared-types";

// The product's own selling points, as bullets, like the website's "Key
// features". Nothing renders for a product with none.
export function ProductFeatures({ product }: { product: Pick<Product, "features"> }) {
  const features = product.features ?? [];
  if (features.length === 0) return null;

  return (
    <View testID="product-features" className="gap-2 rounded-xl border border-neutral-200 p-4">
      <Text className="text-lg font-semibold text-neutral-900">Key features</Text>
      <View className="gap-1.5">
        {features.map((feature, index) => (
          <View key={`${index}-${feature}`} className="flex-row gap-2">
            <Text className="text-sm text-neutral-900">{"•"}</Text>
            <Text className="flex-1 text-sm text-neutral-900">{feature}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
