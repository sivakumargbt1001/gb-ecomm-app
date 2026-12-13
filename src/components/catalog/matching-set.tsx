import { useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { variantChoiceLabel, type Product } from "@geekbase-labs/shared-types";

import { trackEvent } from "../../lib/analytics";
import { addCartItem } from "../../lib/cart-api";
import { fetchMatchingProducts, formatPaise } from "../../lib/catalog-api";
import {
  buyableVariants,
  matchPrice,
  matchingButtonLabel,
  matchingTotal,
  openingChoices,
} from "../../lib/matching-set";
import { useOrdersOpen, useSiteTheme } from "../../lib/site-theme-context";
import { CART_KEY } from "../../lib/use-cart";

// Loads the set and hides itself while loading, on failure, or when the
// product has none: it is an extra beside the product, not something to wait on.
export function MatchingSet({ slug }: { slug: string }) {
  const query = useQuery({
    queryKey: ["matching", slug],
    queryFn: () => fetchMatchingProducts(slug),
    enabled: Boolean(slug),
  });
  if (!query.data || query.data.length === 0) return null;
  // Keyed by slug so a new product screen starts with nothing ticked.
  return <MatchingSetList key={slug} products={query.data} />;
}

function MatchingSetList({ products }: { products: Product[] }) {
  const theme = useSiteTheme();
  const ordersOpen = useOrdersOpen();
  const queryClient = useQueryClient();
  const accent = theme.colors.accent;

  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [chosen, setChosen] = useState<Record<string, string>>(() => openingChoices(products));
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const picked = products.filter((p) => ticked.has(p.id));
  const total = matchingTotal(products, ticked, chosen);

  const toggle = (id: string) =>
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // One at a time, so a refusal (sold out since the screen loaded) names the
  // item it was about and everything before it stays in the bag.
  const addPicked = async () => {
    setError(null);
    setAdding(true);
    try {
      for (const p of picked) {
        const variantId = chosen[p.id];
        try {
          const cart = await addCartItem({
            productId: p.id,
            variantId,
            quantity: 1,
            customOptionValues: {},
          });
          queryClient.setQueryData(CART_KEY, cart);
          void trackEvent("added_to_cart", {
            productId: p.id,
            valueInPaise: matchPrice(p, variantId),
          });
        } catch (err) {
          const reason = err instanceof Error ? err.message : "Could not add it";
          setError(`${p.name}: ${reason}`);
          await queryClient.invalidateQueries({ queryKey: CART_KEY });
          return;
        }
      }
      setTicked(new Set());
      // The same place the main Add to Cart button goes.
      router.navigate("/(tabs)/cart");
    } finally {
      setAdding(false);
    }
  };

  return (
    <View testID="matching-set" className="gap-3 rounded-xl border border-neutral-200 p-4">
      <View className="gap-1">
        <Text className="text-lg font-semibold text-neutral-900">Complete the matching set</Text>
        <Text className="text-sm text-neutral-500">Picked to go with this item.</Text>
      </View>

      {products.map((p, index) => {
        const cover = p.images[0];
        const buyable = buyableVariants(p);
        const isTicked = ticked.has(p.id);
        return (
          <View
            key={p.id}
            testID="matching-item"
            className={`flex-row items-center gap-3 py-2 ${index > 0 ? "border-t border-neutral-100" : ""}`}
          >
            <Pressable
              onPress={() => toggle(p.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isTicked }}
              accessibilityLabel={`Add ${p.name}`}
              testID="matching-tick"
              hitSlop={8}
              className="h-6 w-6 items-center justify-center rounded border-2"
              style={{
                borderColor: isTicked ? accent : "#a3a3a3",
                backgroundColor: isTicked ? accent : "transparent",
              }}
            >
              {isTicked ? <Text className="text-xs font-bold text-white">✓</Text> : null}
            </Pressable>

            <Link push href={`/product/${p.slug}`} asChild>
              <Pressable className="h-16 w-16 overflow-hidden rounded-md bg-neutral-100">
                {cover ? (
                  <Image
                    source={{ uri: cover.url }}
                    accessibilityLabel={cover.alt ?? p.name}
                    className="h-full w-full"
                    resizeMode="cover"
                  />
                ) : null}
              </Pressable>
            </Link>

            <View className="min-w-0 flex-1 gap-1">
              <Pressable onPress={() => toggle(p.id)}>
                <Text numberOfLines={1} className="text-sm font-medium text-neutral-900">
                  {p.name}
                </Text>
                <Text className="text-sm font-semibold text-neutral-900">
                  {formatPaise(matchPrice(p, chosen[p.id]))}
                </Text>
              </Pressable>
              {buyable.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {buyable.map((v) => {
                    const selected = chosen[p.id] === v.id;
                    return (
                      <Pressable
                        key={v.id}
                        onPress={() => setChosen((prev) => ({ ...prev, [p.id]: v.id }))}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        testID="matching-option"
                        className="rounded-full border px-3 py-1"
                        style={{ borderColor: selected ? accent : "#d4d4d4" }}
                      >
                        <Text
                          className="text-xs"
                          style={{ color: selected ? accent : "#404040" }}
                        >
                          {variantChoiceLabel(v)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
          </View>
        );
      })}

      {error ? <Text className="text-sm font-medium text-red-600">{error}</Text> : null}

      <Pressable
        onPress={addPicked}
        disabled={!ordersOpen || adding || picked.length === 0}
        testID="matching-add"
        className="items-center rounded-lg border py-3 disabled:opacity-50"
        style={{ borderColor: accent }}
      >
        <Text className="text-sm font-bold uppercase" style={{ color: accent }}>
          {matchingButtonLabel(picked.length, formatPaise(total), adding)}
        </Text>
      </Pressable>
    </View>
  );
}
