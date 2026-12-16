import { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
import {
  discountPercent,
  initialVariant,
  type Product,
} from "@geekbase-labs/shared-types";

import { ColorSwatches } from "./color-swatches";
import { QuickAddSheet } from "./quick-add-sheet";
import { ProductCardRatingPill } from "../reviews/product-rating";
import { WishlistHeart } from "../wishlist/wishlist-heart";
import { formatPaise, totalStock } from "../../lib/catalog-api";

// Extracted from the catalog tab so the recommendations row renders the same
// card. `className` carries only the caller's layout — the grid stretches its
// cards, the recommendations row gives them a fixed width.
export function ProductCard({
  product,
  className = "",
}: {
  product: Product;
  className?: string;
}) {
  const stock = totalStock(product);
  const soldOut = stock !== null && stock <= 0;
  // A listing card shows the product's first photo only; the product screen
  // has the rest. Arrows over a small card crowded the picture.
  const photo = product.images[0];
  const [quickAdd, setQuickAdd] = useState(false);
  // The same SKU the product screen opens on, so the card's price and struck
  // M.R.P. match what the shopper sees after tapping through.
  const opening = initialVariant(product.variants);
  const priceInPaise = opening?.priceInPaise ?? product.priceInPaise;
  const mrpInPaise = opening?.mrpInPaise ?? null;
  const off = discountPercent(priceInPaise, mrpInPaise);

  return (
    <View
      testID="product-card"
      className={`overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm ${className}`}
    >
      {/* A sibling of the Link, not a child: nesting it would make every tap on
          the heart navigate as well. */}
      <View className="absolute right-2 top-2 z-10">
        <WishlistHeart productId={product.id} productName={product.name} />
      </View>
      {/* push: from a product screen (its recommendations row), a plain
          navigate would swap that screen out, so back skipped it. */}
      <Link push href={`/product/${product.slug}`} asChild>
        <Pressable>
          <View className="bg-neutral-100" style={{ aspectRatio: 3 / 4 }}>
            {photo ? (
              <Image
                testID="card-image"
                source={{ uri: photo.url }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
                accessibilityLabel={photo.alt ?? undefined}
              />
            ) : (
              <View className="h-full w-full items-center justify-center">
                <Text className="text-xs text-neutral-400">No image</Text>
              </View>
            )}
            <ProductCardRatingPill
              rating={product.rating}
              className="absolute bottom-2 left-2"
            />
          </View>
          <View className="gap-1 px-3 pb-3 pt-2.5">
            <Text numberOfLines={1} className="text-sm font-medium text-neutral-900">
              {product.name}
            </Text>
            <ColorSwatches product={product} />
            <View className="flex-row flex-wrap items-baseline gap-x-2">
              <Text className="text-base font-extrabold text-neutral-900">
                {formatPaise(priceInPaise)}
              </Text>
              {off !== null && mrpInPaise !== null ? (
                <>
                  <Text
                    testID="product-card-mrp"
                    className="text-xs text-neutral-500 line-through"
                  >
                    {formatPaise(mrpInPaise)}
                  </Text>
                  <Text className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700">{off}% OFF</Text>
                </>
              ) : null}
            </View>
            {soldOut ? (
              <Text className="text-xs text-red-500">Sold out</Text>
            ) : null}
          </View>
        </Pressable>
      </Link>
      {/* Over the photo, a sibling of the Link like the heart: the bag opens
          the quick add sheet without opening the product. */}
      <View
        pointerEvents="box-none"
        className="absolute left-0 right-0 top-0 z-10"
        style={{ aspectRatio: 3 / 4 }}
      >
        {!soldOut ? (
          <Pressable
            testID="quick-add"
            accessibilityRole="button"
            accessibilityLabel={`Add ${product.name} to cart`}
            onPress={() => setQuickAdd(true)}
            hitSlop={6}
            className="absolute bottom-2 right-2 h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white/90"
          >
            <Ionicons name="bag-outline" size={16} color="#171717" />
          </Pressable>
        ) : null}
      </View>
      {quickAdd ? (
        <QuickAddSheet product={product} visible onClose={() => setQuickAdd(false)} />
      ) : null}
    </View>
  );
}

// A card in a two-column FlatList. A lone card on the last row would stretch
// across both columns into one oversized image, so it gets an empty partner
// that holds the second column. FlatList puts whatever renderItem returns
// straight into the row, so the fragment's two children share it like a pair.
export function GridProductCard({
  product,
  index,
  count,
}: {
  product: Product;
  index: number;
  count: number;
}) {
  const lone = count % 2 === 1 && index === count - 1;
  if (!lone) return <ProductCard product={product} className="flex-1" />;
  return (
    <>
      <ProductCard product={product} className="flex-1" />
      <View className="flex-1" />
    </>
  );
}
