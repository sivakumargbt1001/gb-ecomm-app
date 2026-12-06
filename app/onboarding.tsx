import { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { MAX_INTERESTS } from "@geekbase-labs/shared-types";

import { fetchCategories } from "../src/lib/catalog-api";
import { usePreferences, useSavePreferences } from "../src/lib/use-preferences";

// A friendly glyph for the common storefront categories; anything else keeps
// its initial.
function iconFor(name: string): keyof typeof Ionicons.glyphMap | null {
  const n = name.toLowerCase();
  if (/apparel|cloth|fashion|wear|shirt/.test(n)) return "shirt-outline";
  if (/book|stationer/.test(n)) return "book-outline";
  if (/electronic|mobile|phone|gadget/.test(n)) return "phone-portrait-outline";
  if (/home|kitchen|furniture|decor/.test(n)) return "home-outline";
  if (/beauty|care|health/.test(n)) return "sparkles-outline";
  if (/toy|kid|baby/.test(n)) return "happy-outline";
  if (/sport|fitness|outdoor/.test(n)) return "basketball-outline";
  if (/grocery|food|snack/.test(n)) return "nutrition-outline";
  return null;
}

// Asked once, right after a shopper's first sign-in, and reachable again from
// Account. Skipping is a real answer: it is saved as an empty list so the
// question is not repeated.
export default function OnboardingScreen() {
  const categories = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const preferences = usePreferences();
  const save = useSavePreferences();
  const [picked, setPicked] = useState<string[] | null>(null);

  const selected = picked ?? preferences.data?.interestCategoryIds ?? [];
  const asked = preferences.data?.onboarded ?? false;

  const tiles = useMemo(
    () => (categories.data ?? []).filter((category) => category.parentId === null).slice(0, 12),
    [categories.data],
  );

  function toggle(id: string) {
    setPicked((current) => {
      const list = current ?? selected;
      if (list.includes(id)) return list.filter((item) => item !== id);
      return list.length >= MAX_INTERESTS ? list : [...list, id];
    });
  }

  function finish(ids: string[]) {
    save.mutate(ids, { onSuccess: () => router.replace("/(tabs)") });
  }

  return (
    <View className="flex-1 bg-white" testID="onboarding">
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 64, paddingBottom: 24 }}>
        <Text className="text-3xl font-extrabold text-[#14213d]">What are you into?</Text>
        <Text className="mt-2 text-base leading-6 text-neutral-500">
          Pick a few and we&apos;ll show you the good stuff first. You can change this any time.
        </Text>

        {categories.isLoading ? (
          <ActivityIndicator color="#f97316" className="mt-12" />
        ) : (
          <View className="mt-6 flex-row flex-wrap gap-3">
            {tiles.map((category) => {
              const cover = category.imageUrl;
              const on = selected.includes(category.id);
              return (
                <Pressable
                  key={category.id}
                  testID={`interest-${category.slug}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => toggle(category.id)}
                  className={`overflow-hidden rounded-2xl border-2 ${
                    on ? "border-orange-500" : "border-neutral-100"
                  }`}
                  style={{ width: "47.5%" }}
                >
                  <View className="aspect-[4/3] items-center justify-center bg-orange-50">
                    {cover ? (
                      <Image
                        source={{ uri: cover }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : iconFor(category.name) ? (
                      <Ionicons name={iconFor(category.name)!} size={44} color="#fb923c" />
                    ) : (
                      <Text className="text-4xl font-extrabold text-orange-300">
                        {category.name.charAt(0).toUpperCase()}
                      </Text>
                    )}
                    {on ? (
                      <View className="absolute right-2 top-2 h-6 w-6 items-center justify-center rounded-full bg-orange-500">
                        <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                      </View>
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={1}
                    className={`px-3 py-2.5 text-sm font-semibold ${
                      on ? "bg-orange-50 text-orange-700" : "text-neutral-800"
                    }`}
                  >
                    {category.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View className="gap-1 border-t border-neutral-100 bg-white px-5 pb-14 pt-3">
        <Pressable
          testID="onboarding-continue"
          accessibilityRole="button"
          disabled={selected.length === 0 || save.isPending}
          onPress={() => finish(selected)}
          className={`items-center rounded-xl bg-orange-500 py-3.5 ${
            selected.length === 0 || save.isPending ? "opacity-50" : ""
          }`}
        >
          <Text className="text-base font-bold text-white">
            {save.isPending
              ? "Saving..."
              : selected.length > 0
                ? `Continue (${selected.length})`
                : "Pick at least one"}
          </Text>
        </Pressable>
        <Pressable
          testID="onboarding-skip"
          accessibilityRole="button"
          disabled={save.isPending}
          onPress={() => (asked ? router.back() : finish([]))}
          className="items-center py-3"
        >
          <Text className="text-sm font-semibold text-neutral-500">
            {asked ? "Cancel" : "Skip for now"}
          </Text>
        </Pressable>
        {save.isError ? (
          <Text className="text-center text-xs text-red-600">{save.error.message}</Text>
        ) : null}
      </View>
    </View>
  );
}
