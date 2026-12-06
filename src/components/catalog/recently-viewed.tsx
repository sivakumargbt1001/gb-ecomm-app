import { useCallback, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { Link, useFocusEffect } from "expo-router";
import { discountPercent } from "@geekbase-labs/shared-types";

import { formatPaise } from "../../lib/catalog-api";
import { loadRecentlyViewed, type RecentProduct } from "../../lib/recently-viewed";

// One horizontal row of small cards. Re-read on focus so it is current after
// the shopper opens a product and comes back.
export function RecentlyViewed({ excludeId }: { excludeId?: string }) {
  const [items, setItems] = useState<RecentProduct[]>([]);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      void loadRecentlyViewed().then((list) => {
        if (live) setItems(list.filter((p) => p.id !== excludeId));
      });
      return () => {
        live = false;
      };
    }, [excludeId]),
  );

  if (items.length === 0) return null;

  return (
    <View testID="recently-viewed" className="gap-3 border-t border-neutral-200 pt-6">
      <Text className="text-lg font-semibold text-neutral-900">Recently viewed</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12 }}
      >
        {items.map((p) => {
          const off = discountPercent(p.priceInPaise, p.mrpInPaise);
          return (
            <Link key={p.id} push href={`/product/${p.slug}`} asChild>
              <Pressable className="w-32 overflow-hidden rounded-xl border border-neutral-200">
                <View className="aspect-square bg-neutral-100">
                  {p.image ? (
                    <Image source={{ uri: p.image }} className="h-full w-full" resizeMode="cover" />
                  ) : null}
                </View>
                <View className="gap-0.5 p-2">
                  <Text numberOfLines={2} className="text-sm font-medium text-neutral-900">
                    {p.name}
                  </Text>
                  <View className="flex-row flex-wrap items-baseline gap-x-1">
                    <Text className="text-sm font-semibold text-neutral-900">
                      {formatPaise(p.priceInPaise)}
                    </Text>
                    {off !== null && p.mrpInPaise !== null ? (
                      <Text className="text-xs font-medium text-red-600">-{off}%</Text>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            </Link>
          );
        })}
      </ScrollView>
    </View>
  );
}
