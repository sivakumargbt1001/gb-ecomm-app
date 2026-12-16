import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  discountPercent,
  hasVariantOptions,
  imagesForColor,
  openingVariant,
  type Product,
} from "@geekbase-labs/shared-types";

import { ProductGallery } from "./product-gallery";
import { VariantPicker } from "./variant-picker";
import { OrdersPausedNote } from "../cart/orders-paused-note";
import { fetchProductOptionFields, formatPaise } from "../../lib/catalog-api";
import { quickAddBlock } from "../../lib/quick-add";
import { trackEvent } from "../../lib/analytics";
import { useCart } from "../../lib/use-cart";
import { useOrdersOpen, useSiteTheme } from "../../lib/site-theme-context";

// Photos, colour, size and Add to Cart for a product, opened from the bag on
// a listing card so the shopper need not leave the list. "See full product
// details" at the foot opens the product screen. A product that asks for typed
// or uploaded details sends the shopper there to fill them in.
export function QuickAddSheet({
  product,
  visible,
  onClose,
}: {
  product: Product;
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const theme = useSiteTheme();
  const ordersOpen = useOrdersOpen();
  const { add } = useCart();
  const [variantId, setVariantId] = useState<string | null>(null);

  // The same key the product screen uses, so opening it next costs nothing.
  const optionFieldsQuery = useQuery({
    queryKey: ["product", product.slug, "option-fields"],
    queryFn: () => fetchProductOptionFields(product.slug),
    enabled: visible,
  });

  const variants = product.variants;
  const withOptions = hasVariantOptions(variants, product.variantOptions);
  const effectiveId = variantId ?? openingVariant(variants, null)?.id ?? null;
  const selected = variants.find((v) => v.id === effectiveId);
  const color =
    withOptions && product.variantOptions.color ? (selected?.color ?? null) : null;
  const images = color === null ? product.images : imagesForColor(product.images, color);
  const priceInPaise = selected?.priceInPaise ?? product.priceInPaise;
  const mrpInPaise = selected?.mrpInPaise ?? null;
  const off = discountPercent(priceInPaise, mrpInPaise);
  const block = quickAddBlock(product, selected, optionFieldsQuery.data ?? []);

  const openProduct = () => {
    onClose();
    router.push(`/product/${product.slug}`);
  };

  const addToCart = () => {
    add.mutate(
      { productId: product.id, variantId: effectiveId ?? undefined, quantity: 1, customOptionValues: {} },
      {
        onSuccess: () => {
          void trackEvent("added_to_cart", { productId: product.id, valueInPaise: priceInPaise });
          onClose();
          // As from the product screen: straight to the cart.
          router.navigate("/(tabs)/cart");
        },
      },
    );
  };

  const label =
    block === "sold-out" || block === "variant-sold-out"
      ? "Sold Out"
      : block === "needs-details"
        ? "Add details on product page"
        : add.isPending
          ? "Adding..."
          : "Add to Cart";

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}>
        <Pressable
          testID="quick-add-backdrop"
          onPress={onClose}
          accessibilityLabel="Close quick view"
          className="flex-1"
        />
        <View
          testID="quick-add-sheet"
          className="max-h-[90%] rounded-t-2xl bg-white"
          style={{ paddingBottom: insets.bottom }}
        >
          <View className="flex-row items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
            <View className="flex-1">
              <Text className="text-xs font-medium uppercase text-neutral-500">Quick view</Text>
              <Text numberOfLines={2} className="text-lg font-semibold text-neutral-900">
                {product.name}
              </Text>
            </View>
            <Pressable
              testID="quick-add-close"
              onPress={onClose}
              accessibilityLabel="Close quick view"
              className="p-1"
            >
              <Ionicons name="close" size={22} color={theme.colors.primary} />
            </Pressable>
          </View>

          <ScrollView contentContainerClassName="gap-5 pb-5">
            <ProductGallery key={color ?? ""} images={images} />
            <View className="gap-5 px-5">
              <View className="flex-row flex-wrap items-baseline gap-x-3">
                <Text testID="quick-add-price" className="text-2xl font-bold text-neutral-900">
                  {formatPaise(priceInPaise)}
                </Text>
                {off !== null && mrpInPaise !== null ? (
                  <>
                    <Text className="text-sm text-neutral-500 line-through">
                      {formatPaise(mrpInPaise)}
                    </Text>
                    <Text className="text-sm font-semibold text-emerald-600">{off}% OFF</Text>
                  </>
                ) : null}
              </View>
              {withOptions ? (
                <VariantPicker
                  variants={variants}
                  images={product.images}
                  options={product.variantOptions}
                  selected={selected}
                  onSelect={setVariantId}
                />
              ) : null}
            </View>
          </ScrollView>

          <View className="gap-2 border-t border-neutral-100 px-5 pt-3">
            {!ordersOpen ? <OrdersPausedNote className="text-center" /> : null}
            {add.isError ? (
              <Text className="text-center text-sm text-red-600">{add.error.message}</Text>
            ) : null}
            <Pressable
              testID="quick-add-to-cart"
              onPress={block === "needs-details" ? openProduct : addToCart}
              disabled={
                optionFieldsQuery.isPending ||
                add.isPending ||
                (block !== null && block !== "needs-details") ||
                (!ordersOpen && block !== "needs-details")
              }
              className="items-center rounded-lg py-4 disabled:opacity-50"
              style={{ backgroundColor: theme.colors.accent }}
            >
              {optionFieldsQuery.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-base font-semibold text-white">{label}</Text>
              )}
            </Pressable>
            <Pressable
              testID="quick-add-full-details"
              onPress={openProduct}
              className="flex-row items-center justify-center gap-1 py-3"
            >
              <Text className="text-sm font-semibold text-neutral-900 underline">
                See full product details
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#171717" />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
