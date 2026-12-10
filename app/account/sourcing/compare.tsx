import { useQuery } from "@tanstack/react-query";
import { Link, Stack } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from "react-native";

import { SignInRequired } from "../../../src/components/account/sign-in-required";
import { Button, Chip, Stars } from "../../../src/components/sourcing/ui";
import { StatePicker } from "../../../src/components/ui/state-picker";
import { formatPaise } from "../../../src/lib/catalog-api";
import { useAuthStore } from "../../../src/lib/auth-store";
import { canUseSourcingFor, mapsUrl, telUrl } from "../../../src/lib/sourcing";
import { compareProduct } from "../../../src/lib/sourcing-api";
import { useCurrentPosition } from "../../../src/lib/use-current-position";
import { KeyboardAwareScrollView } from "../../../src/components/ui/keyboard-aware-scroll-view";

export default function CompareScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "Compare prices" }} />
      <Compare />
    </SignInRequired>
  );
}

function Compare() {
  const user = useAuthStore((state) => state.user);
  const [product, setProduct] = useState("");
  const [state, setState] = useState("");
  const [minQuality, setMinQuality] = useState<number | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  const geo = useCurrentPosition();

  const { data: rows, isFetching, error } = useQuery({
    queryKey: ["sourcing", "compare", applied, state, minQuality, geo.position],
    enabled: applied !== null && applied !== "" && canUseSourcingFor(user),
    queryFn: () =>
      compareProduct({
        product: applied as string,
        ...(state ? { state } : {}),
        ...(minQuality ? { minQuality } : {}),
        ...(geo.position ? { lat: geo.position.lat, lng: geo.position.lng } : {}),
      }),
  });

  if (!canUseSourcingFor(user)) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-center text-base text-neutral-600">You do not have access to sourcing.</Text>
      </View>
    );
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-neutral-50" contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }}>
      <Text className="text-sm text-neutral-600">The same product across suppliers, cheapest first. Only approved suppliers and prices still in force are shown.</Text>
      <TextInput
        testID="compare-product"
        accessibilityLabel="Product"
        value={product}
        onChangeText={setProduct}
        onSubmitEditing={() => setApplied(product.trim())}
        returnKeyType="search"
        placeholder="Product or category"
        placeholderTextColor="#a3a3a3"
        className="rounded-lg border border-neutral-300 bg-white px-4 py-3 text-base"
      />
      <StatePicker value={state} onChange={setState} testID="compare-state" />
      <View className="flex-row flex-wrap gap-2">
        {[null, 5, 4, 3].map((n) => (
          <Chip key={String(n)} testID={`compare-quality-${n ?? "any"}`} label={n ? `${n}★ and up` : "Any quality"} selected={minQuality === n} onPress={() => setMinQuality(n)} />
        ))}
        <Chip testID="compare-near" label={geo.position ? "Distances shown" : geo.locating ? "Locating…" : "Show distances"} selected={geo.position !== null} onPress={() => void geo.locate()} />
      </View>
      {geo.error ? <Text className="text-sm text-red-600">{geo.error}</Text> : null}
      <Button testID="compare-go" label="Compare" disabled={product.trim() === ""} onPress={() => setApplied(product.trim())} />
      {error ? <Text className="text-sm text-red-600">{error.message}</Text> : null}
      {isFetching ? <ActivityIndicator /> : null}
      {applied && !isFetching && rows?.length === 0 ? (
        <Text testID="compare-empty" className="py-6 text-center text-neutral-500">
          No approved supplier has a current price for that.
        </Text>
      ) : null}

      {(rows ?? []).map((row, index) => (
        <View key={row.offeringId} testID="compare-row" className="gap-1 rounded-2xl bg-white p-4 shadow-sm">
          <View className="flex-row items-baseline justify-between">
            <Text className="text-lg font-bold text-neutral-900">
              {formatPaise(row.currentPricePaise)}
              <Text className="text-sm font-normal text-neutral-500"> / {row.unit}</Text>
            </Text>
            {index === 0 ? <Text className="text-xs font-semibold text-orange-600">Lowest</Text> : null}
          </View>
          <Text className="text-sm text-neutral-800">
            {row.productName}
            {row.specification ? ` · ${row.specification}` : ""}
          </Text>
          <Link href={{ pathname: "/account/sourcing/[id]", params: { id: row.source.id } }} asChild>
            <Pressable accessibilityRole="button">
              <Text className="text-sm font-semibold text-orange-700">
                {row.source.name} <Text className="font-normal text-neutral-500">{row.source.code}</Text>
              </Text>
            </Pressable>
          </Link>
          <Text className="text-xs text-neutral-500">
            {row.source.city}, {row.source.state}
            {row.distanceKm !== null ? ` · ${row.distanceKm} km` : ""} · quoted {row.quotedOn}
            {(row.minQuantity ?? row.moq) ? ` · min ${row.minQuantity ?? row.moq} ${row.unit}` : ""}
          </Text>
          <Stars rating={row.qualityRating} />
          <View className="mt-1 flex-row gap-2">
            <View className="flex-1">
              <Button label="Call" variant="secondary" onPress={() => void Linking.openURL(telUrl(row.source.phone))} />
            </View>
            <View className="flex-1">
              <Button label="Map" variant="secondary" onPress={() => void Linking.openURL(mapsUrl(row.source.latitude, row.source.longitude, `${row.source.city}, ${row.source.state}`))} />
            </View>
          </View>
        </View>
      ))}
    </KeyboardAwareScrollView>
  );
}
