import { Image, Pressable, ScrollView, Text, View } from "react-native";
import type { Category } from "@geekbase-labs/shared-types";

import { useCatalogFilterStore } from "../../lib/catalog-filter-store";

// Same as the website's home row: the top-level categories as circles, with
// the picture set in the admin, or the first letter when there is none.
// Tapping one narrows the grid below to it.
const MAX_CIRCLES = 6;

export function CategoryCircles({ categories }: { categories: Category[] }) {
  const setCategorySlug = useCatalogFilterStore((state) => state.setCategorySlug);
  const top = categories.filter((category) => category.parentId === null).slice(0, MAX_CIRCLES);
  if (top.length === 0) return null;

  return (
    <ScrollView
      testID="category-circles"
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 20, paddingHorizontal: 4, flexGrow: 1, justifyContent: "center" }}
    >
      {top.map((category) => (
        <Pressable
          key={category.id}
          testID="category-circle"
          accessibilityRole="button"
          accessibilityLabel={category.name}
          onPress={() => setCategorySlug(category.slug)}
          className="w-20 items-center gap-2"
        >
          <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-orange-50">
            {category.imageUrl ? (
              <Image
                testID="category-circle-image"
                source={{ uri: category.imageUrl }}
                className="h-full w-full"
                resizeMode="cover"
              />
            ) : (
              <Text className="text-2xl font-bold text-orange-500">
                {category.name.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>
          <Text numberOfLines={1} className="text-center text-xs font-semibold text-neutral-900">
            {category.name}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
