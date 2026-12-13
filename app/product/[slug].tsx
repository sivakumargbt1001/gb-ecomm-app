import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  View,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  discountPercent,
  hasVariantOptions,
  imagesForColor,
  openingVariant,
  type ProductOptionField,
} from "@geekbase-labs/shared-types";
import * as DocumentPicker from "expo-document-picker";

import { OptionField } from "../../src/components/catalog/option-field";
import { ProductGallery } from "../../src/components/catalog/product-gallery";
import { VariantPicker } from "../../src/components/catalog/variant-picker";
import { ProductRecommendations } from "../../src/components/catalog/product-recommendations";
import { MatchingSet } from "../../src/components/catalog/matching-set";
import { ProductFeatures } from "../../src/components/catalog/product-features";
import { ProductSpecs } from "../../src/components/catalog/product-specs";
import { SoldByCard } from "../../src/components/catalog/sold-by-card";
import { DeliveryDetails } from "../../src/components/delivery/delivery-details";
import { Breadcrumbs } from "../../src/components/catalog/breadcrumbs";
import { ProductRating } from "../../src/components/reviews/product-rating";
import { ProductReviews } from "../../src/components/reviews/product-reviews";
import { WishlistHeart } from "../../src/components/wishlist/wishlist-heart";
import { ShareProductButton } from "../../src/components/catalog/share-product-button";
import { OrdersPausedNote } from "../../src/components/cart/orders-paused-note";
import {
  fetchCategories,
  fetchProduct,
  fetchProductOptionFields,
  fetchProductSeller,
  formatPaise,
} from "../../src/lib/catalog-api";
import { trackEvent } from "../../src/lib/analytics";
import { RecentlyViewed } from "../../src/components/catalog/recently-viewed";
import { useRecordRecentlyViewed } from "../../src/lib/recently-viewed";
import { useTrackEvent } from "../../src/lib/use-track-event";
import { useCart } from "../../src/lib/use-cart";
import { useProductReviews } from "../../src/lib/use-reviews";
import { useOrdersOpen, useSiteTheme } from "../../src/lib/site-theme-context";
import { uploadOptionFile } from "../../src/lib/cart-api";
import { KeyboardAwareScrollView } from "../../src/components/ui/keyboard-aware-scroll-view";
import { ExpandableText } from "../../src/components/catalog/expandable-text";

export default function ProductDetailScreen() {
  // `color` comes from a card's colour swatch, so the screen opens on it.
  const { slug, color: askedColor } = useLocalSearchParams<{ slug: string; color?: string }>();

  const productQuery = useQuery({
    queryKey: ["product", slug],
    queryFn: () => fetchProduct(slug),
    enabled: Boolean(slug),
  });

  const optionFieldsQuery = useQuery({
    queryKey: ["product", slug, "option-fields"],
    queryFn: () => fetchProductOptionFields(slug),
    enabled: Boolean(slug),
  });

  // The whole tree, for the spec fields each ancestor category adds; and who
  // sells this. Neither holds the page up: both blocks appear when they land.
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });
  const sellerQuery = useQuery({
    queryKey: ["product", slug, "seller"],
    queryFn: () => fetchProductSeller(slug),
    enabled: Boolean(slug),
  });

  // The rating line under the name; the reviews section further down reads
  // the same query, so nothing is fetched twice.
  const { summary: reviewSummary } = useProductReviews(productQuery.data?.id ?? "");

  const { add } = useCart();
  const theme = useSiteTheme();
  const ordersOpen = useOrdersOpen();

  // Above the loading and not-found early returns, so the hook order is stable;
  // `enabled` holds the event back until the product itself has loaded.
  const viewedProductId = productQuery.data?.id;
  useTrackEvent(
    "product_viewed",
    viewedProductId ? { productId: viewedProductId } : {},
    Boolean(viewedProductId),
  );

  useRecordRecentlyViewed(productQuery.data);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );
  const [quantity, setQuantity] = useState(1);
  const [optionValues, setOptionValues] = useState<
    Record<string, string | number>
  >({});
  const [fileNames, setFileNames] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  if (productQuery.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator />
      </View>
    );
  }

  if (productQuery.isError || !productQuery.data) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-center text-neutral-500">Product not found.</Text>
      </View>
    );
  }

  const product = productQuery.data;
  const brand = product.brand;
  const optionFields = optionFieldsQuery.data ?? [];
  const variants = product.variants;
  const withOptions = hasVariantOptions(variants, product.variantOptions);

  const effectiveVariantId =
    selectedVariantId ?? openingVariant(variants, askedColor)?.id ?? null;

  const selectedVariant = variants.find((v) => v.id === effectiveVariantId);

  const isSoldOut =
    variants.length > 0 && variants.every((v) => v.stock <= 0);
  const variantSoldOut = selectedVariant ? selectedVariant.stock <= 0 : false;

  // The gallery follows the chosen colour, as on the website.
  const color =
    withOptions && product.variantOptions.color ? (selectedVariant?.color ?? null) : null;
  const galleryImages =
    color === null ? product.images : imagesForColor(product.images, color);

  const unitPriceInPaise = selectedVariant?.priceInPaise ?? product.priceInPaise;
  const mrpInPaise = selectedVariant?.mrpInPaise ?? null;
  const off = discountPercent(unitPriceInPaise, mrpInPaise);
  // Never more than the chosen SKU has; the cart rejects anything above it.
  const maxQuantity = selectedVariant
    ? Math.max(1, Math.min(99, selectedVariant.stock))
    : 99;
  const effectiveQuantity = Math.min(quantity, maxQuantity);

  function setOptionValue(fieldId: string, value: string | number) {
    setOptionValues((prev) => ({ ...prev, [fieldId]: value }));
  }

  async function handlePickFile(field: ProductOptionField) {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/*", "application/pdf"],
        copyToCacheDirectory: true,
      });

      if (result.canceled || result.assets.length === 0) return;

      const asset = result.assets[0];
      setUploading(true);
      try {
        const uploaded = await uploadOptionFile({
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType ?? "application/octet-stream",
        });
        setOptionValues((prev) => ({ ...prev, [field.id]: uploaded.url }));
        setFileNames((prev) => ({ ...prev, [field.id]: asset.name }));
      } finally {
        setUploading(false);
      }
    } catch {
      Alert.alert("Upload failed", "Could not upload the file. Please try again.");
    }
  }

  function validateRequiredFields(): boolean {
    for (const field of optionFields) {
      if (field.required && !optionValues[field.id]) {
        Alert.alert("Required field", `Please fill in "${field.label}".`);
        return false;
      }
    }
    return true;
  }

  function handleAddToCart() {
    if (!validateRequiredFields()) return;

    add.mutate(
      {
        productId: product.id,
        variantId: effectiveVariantId ?? undefined,
        quantity: effectiveQuantity,
        customOptionValues: optionValues,
      },
      {
        onSuccess: () => {
          // Reported after the server accepted the line, so the funnel counts
          // real additions rather than taps that failed on stock.
          void trackEvent("added_to_cart", {
            productId: product.id,
            valueInPaise: unitPriceInPaise * effectiveQuantity,
          });
          router.navigate("/(tabs)/cart");
        },
      },
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: product.name }} />
      <KeyboardAwareScrollView className="flex-1 bg-white" testID="product-detail">
        {/* The trail on the left, the product's share link on the right, as on the website. */}
        <View className="flex-row items-center justify-between gap-2 pr-4">
          <View className="flex-1">
            <Breadcrumbs
              categoryId={product.categoryId}
              categories={categoriesQuery.data ?? []}
              current={product.name}
            />
          </View>
          <ShareProductButton slug={product.slug} productName={product.name} />
        </View>
        <ProductGallery key={color ?? ""} images={galleryImages} />

        <View className="gap-6 p-5">
          <View className="gap-1">
            {brand ? (
              <Pressable
                testID="product-brand"
                onPress={() => router.push(`/brand/${encodeURIComponent(brand)}`)}
                accessibilityRole="link"
                accessibilityLabel={`See every ${brand} product`}
                className="self-start"
              >
                <Text className="text-xs uppercase tracking-wide text-neutral-500 underline">
                  {brand}
                </Text>
              </Pressable>
            ) : null}
            <View className="flex-row items-start justify-between gap-4">
              <Text className="flex-1 text-2xl font-semibold text-neutral-900">
                {product.name}
              </Text>
              <WishlistHeart productId={product.id} productName={product.name} />
            </View>
            <ProductRating summary={reviewSummary} />
            <View className="mt-1 flex-row flex-wrap items-baseline gap-x-3">
              <Text testID="product-price" className="text-3xl font-bold text-neutral-900">
                {formatPaise(unitPriceInPaise)}
              </Text>
              {off !== null && mrpInPaise !== null ? (
                <Text className="text-base text-neutral-500">
                  MRP{" "}
                  <Text testID="product-mrp" className="line-through">
                    {formatPaise(mrpInPaise)}
                  </Text>
                </Text>
              ) : null}
              {off !== null ? (
                <Text testID="product-discount" className="text-base font-semibold text-emerald-600">
                  -{off}%
                </Text>
              ) : null}
            </View>
            <Text testID="price-tax-note" className="text-xs font-medium text-emerald-700">
              Inclusive of all taxes
            </Text>
            {selectedVariant ? (
              <Text
                testID="stock-status"
                className={`text-sm font-medium ${
                  selectedVariant.stock <= 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {selectedVariant.stock <= 0 ? "Out of stock" : "In stock"}
              </Text>
            ) : null}
          </View>

          {product.condition !== "new" ? (
            <View className="self-start rounded-full bg-amber-50 px-3 py-1">
              <Text testID="product-condition" className="text-xs font-medium text-amber-800">
                {product.condition === "refurbished" ? "Refurbished" : "Pre-owned"}
              </Text>
            </View>
          ) : null}

          {withOptions ? (
            <VariantPicker
              variants={variants}
              images={product.images}
              options={product.variantOptions}
              selected={selectedVariant}
              onSelect={setSelectedVariantId}
            />
          ) : null}

          {variants.length > 0 && !withOptions ? (
            <View className="gap-2">
              <Text className="text-sm font-medium text-neutral-800">
                Options
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {variants.map((variant) => {
                  const isSelected = variant.id === effectiveVariantId;
                  const outOfStock = variant.stock <= 0;
                  return (
                    <Pressable
                      key={variant.id}
                      testID="variant"
                      onPress={() => {
                        if (!outOfStock) setSelectedVariantId(variant.id);
                      }}
                      className={`rounded-lg border px-3 py-1.5 ${
                        isSelected
                          ? "border-orange-500 bg-orange-500"
                          : outOfStock
                            ? "border-neutral-200"
                            : "border-neutral-300"
                      }`}
                    >
                      <Text
                        className={
                          isSelected
                            ? "text-sm text-white"
                            : outOfStock
                              ? "text-sm text-neutral-400 line-through"
                              : "text-sm text-neutral-800"
                        }
                      >
                        {variant.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {optionFields.length > 0 ? (
            <View className="gap-4 rounded-xl border border-neutral-200 p-4">
              <Text className="text-sm font-medium text-neutral-800">
                Customize your order
              </Text>
              {optionFields.map((field) => (
                <OptionField
                  key={field.id}
                  field={field}
                  value={optionValues[field.id]}
                  onChangeValue={(val) => setOptionValue(field.id, val)}
                  onPickFile={() => handlePickFile(field)}
                  fileName={fileNames[field.id]}
                />
              ))}
            </View>
          ) : null}

          {/* Quantity */}
          <View className="flex-row items-center gap-4">
            <Text className="text-sm font-medium text-neutral-800">Qty</Text>
            <View className="flex-row items-center rounded-lg border border-neutral-300">
              <Pressable
                onPress={() => setQuantity(Math.max(1, effectiveQuantity - 1))}
                className="px-4 py-2"
                testID="qty-minus"
              >
                <Text className="text-lg font-semibold text-neutral-700">
                  -
                </Text>
              </Pressable>
              <Text
                className="min-w-[32px] text-center text-base font-medium"
                testID="qty-value"
              >
                {effectiveQuantity}
              </Text>
              <Pressable
                onPress={() => setQuantity(Math.min(maxQuantity, effectiveQuantity + 1))}
                disabled={effectiveQuantity >= maxQuantity}
                className="px-4 py-2 disabled:opacity-40"
                testID="qty-plus"
              >
                <Text className="text-lg font-semibold text-neutral-700">
                  +
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Add to Cart */}
          {!ordersOpen ? <OrdersPausedNote className="text-center" /> : null}
          <Pressable
            onPress={handleAddToCart}
            disabled={
              !ordersOpen || add.isPending || isSoldOut || variantSoldOut || uploading
            }
            className="items-center rounded-lg py-4 disabled:opacity-50"
            style={{ backgroundColor: theme.colors.accent }}
            testID="add-to-cart-button"
          >
            <Text className="text-base font-semibold text-white">
              {isSoldOut || variantSoldOut
                ? "Sold Out"
                : add.isPending
                  ? "Adding..."
                  : uploading
                    ? "Uploading..."
                    : "Add to Cart"}
            </Text>
          </Pressable>

          {add.isError ? (
            <Text className="text-center text-sm text-red-600">
              {add.error.message}
            </Text>
          ) : null}

          {/* Right under the buy box, as on the website: the product is still
              added from its own button, these from this one. */}
          <MatchingSet slug={product.slug} />

          <View testID="trust-strip" className="flex-row flex-wrap gap-x-5 gap-y-1">
            {[product.returnable !== false ? "7-day easy returns" : "No returns on this item", "Secure online payment"].map((item) => (
              <Text key={item} className="text-sm text-neutral-500">
                <Text className="text-emerald-600">✓ </Text>
                {item}
              </Text>
            ))}
          </View>

          <DeliveryDetails dispatchDelayDays={product.dispatchDelayDays ?? 0} />

          <ProductFeatures product={product} />

          {product.description ? (
            <View
              testID="product-description"
              className="gap-2 rounded-xl border border-neutral-200 p-4"
            >
              <Text className="text-lg font-semibold text-neutral-900">Product details</Text>
              <ExpandableText text={product.description} testID="product-description-text" />
            </View>
          ) : null}

          <ProductSpecs
            product={product}
            categories={categoriesQuery.data ?? []}
          />

          {sellerQuery.isSuccess ? (
            <SoldByCard store={sellerQuery.data} siteName={theme.siteName} />
          ) : null}

          <ProductRecommendations productId={product.id} />

          <ProductReviews productId={product.id} />

          <RecentlyViewed excludeId={product.id} />
        </View>
      </KeyboardAwareScrollView>
    </>
  );
}
