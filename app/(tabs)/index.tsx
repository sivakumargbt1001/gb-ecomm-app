import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";

import { ProductCard } from "../../src/components/catalog/product-card";
import { CategoryCircles } from "../../src/components/storefront/category-circles";
import { DeliveryPicker } from "../../src/components/delivery/delivery-picker";
import { SORTS } from "../../src/components/storefront/catalog-menu";
import { PickedForYou } from "../../src/components/storefront/picked-for-you";
import { PromoBannerRail } from "../../src/components/storefront/promo-banner-rail";
import { RecentlyViewed } from "../../src/components/catalog/recently-viewed";
import { fetchCategories } from "../../src/lib/catalog-api";
import { countNarrowing, useCatalogFilterStore } from "../../src/lib/catalog-filter-store";
import { useCatalogProducts } from "../../src/lib/use-catalog-products";
import { useSiteTheme } from "../../src/lib/site-theme-context";

export default function CatalogScreen() {
  const theme = useSiteTheme();
  const filters = useCatalogFilterStore();
  const { categorySlug, sort, openMenu } = filters;
  const narrowed = countNarrowing(filters);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const productsQuery = useCatalogProducts();

  // The selected category's intro, the same words the website shows above
  // its grid, so a shopper on either sees the same page.
  const selectedCategory = categorySlug
    ? categoriesQuery.data?.find((category) => category.slug === categorySlug)
    : undefined;

  return (
    <View className="flex-1 bg-white">
      {theme.announcement ? (
        <Text
          testID="header-announcement"
          className="bg-[#0b1f5c] px-4 py-2 text-center text-xs font-medium tracking-wide text-orange-200"
        >
          {theme.announcement}
        </Text>
      ) : null}

      <DeliveryPicker />

      {/* What the grid is currently narrowed to; the ☰ button in the header
          is where it changes. */}
      <Pressable
        testID="catalog-filter-summary"
        onPress={openMenu}
        accessibilityRole="button"
        accessibilityLabel="Open menu"
        className="flex-row items-center justify-between px-4 py-3"
      >
        <Text className="text-lg font-extrabold text-[#0b1f5c]" numberOfLines={1}>
          {selectedCategory?.name ?? "All products"}
          {narrowed > 0 ? (
            <Text testID="catalog-narrowing-count" className="text-neutral-500">
              {" "}· {narrowed} filter{narrowed === 1 ? "" : "s"}
            </Text>
          ) : null}
        </Text>
        <Text className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-600">
          {SORTS.find((option) => option.value === sort)?.label} ▾
        </Text>
      </Pressable>

      {selectedCategory?.description ? (
        <Text
          testID="category-intro"
          className="border-b border-neutral-100 px-4 py-3 text-sm leading-5 text-neutral-600"
          numberOfLines={3}
        >
          {selectedCategory.description}
        </Text>
      ) : null}

      {productsQuery.isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#f96a0b" />
        </View>
      ) : productsQuery.isError ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-neutral-500">
            Could not load products.
          </Text>
        </View>
      ) : (
        <FlatList
          testID="product-list"
          data={productsQuery.data?.items ?? []}
          keyExtractor={(item) => item.id}
          numColumns={2}
          ListHeaderComponent={
            <>
              {!categorySlug ? <CategoryCircles categories={categoriesQuery.data ?? []} /> : null}
              <PromoBannerRail />
              {narrowed === 0 && !categorySlug ? <PickedForYou /> : null}
            </>
          }
          ListFooterComponent={<RecentlyViewed />}
          contentContainerStyle={{ gap: 16, padding: 16 }}
          columnWrapperStyle={{ gap: 16 }}
          ListEmptyComponent={
            <Text className="mt-16 text-center text-neutral-500">
              No products found.
            </Text>
          }
          renderItem={({ item }) => (
            <ProductCard product={item} className="flex-1" />
          )}
        />
      )}
    </View>
  );
}

