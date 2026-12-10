import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, Stack, router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from "react-native";
import { SOURCE_CATEGORIES, SOURCE_CATEGORY_LABEL, type SourceCategory, type SourceListItem } from "@geekbase-labs/shared-types";

import { SignInRequired } from "../../../src/components/account/sign-in-required";
import { Button, Chip, Stars } from "../../../src/components/sourcing/ui";
import { formatPaise } from "../../../src/lib/catalog-api";
import { useAuthStore } from "../../../src/lib/auth-store";
import { mapsUrl, canUseSourcingFor, STATUS_LABEL, telUrl } from "../../../src/lib/sourcing";
import { listSources, type SourceFilters } from "../../../src/lib/sourcing-api";
import { useCurrentPosition } from "../../../src/lib/use-current-position";
import { KeyboardAwareScrollView } from "../../../src/components/ui/keyboard-aware-scroll-view";

const SORTS: { value: NonNullable<SourceFilters["sort"]>; label: string }[] = [
  { value: "recent", label: "Newest" },
  { value: "price", label: "Cheapest" },
  { value: "quality", label: "Best quality" },
  { value: "distance", label: "Nearest" },
];

const PAGE = 25;

export default function SourcingScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "Sourcing" }} />
      <Sourcing />
    </SignInRequired>
  );
}

function Sourcing() {
  const user = useAuthStore((state) => state.user);
  if (!canUseSourcingFor(user)) {
    return (
      <View testID="sourcing-denied" className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-center text-base text-neutral-600">You do not have access to sourcing.</Text>
      </View>
    );
  }
  return <SourceList />;
}

function SourceList() {
  const [search, setSearch] = useState("");
  const [product, setProduct] = useState("");
  const [category, setCategory] = useState<SourceCategory | null>(null);
  const [sort, setSort] = useState<NonNullable<SourceFilters["sort"]>>("recent");
  const [applied, setApplied] = useState({ search: "", product: "" });
  const [pageSize, setPageSize] = useState(PAGE);
  const geo = useCurrentPosition();

  const filters: SourceFilters = {
    ...(applied.search ? { search: applied.search } : {}),
    ...(applied.product ? { product: applied.product } : {}),
    ...(category ? { category } : {}),
    ...(geo.position ? { lat: geo.position.lat, lng: geo.position.lng } : {}),
    sort,
    pageSize,
  };
  const { data, isFetching, error } = useQuery({
    queryKey: ["sourcing", "sources", filters],
    queryFn: () => listSources(filters),
    placeholderData: keepPreviousData,
  });
  const sources = data?.sources ?? [];

  const pickSort = async (value: typeof sort) => {
    if (value === "distance" && !geo.position) {
      const found = await geo.locate();
      if (!found) return;
    }
    setSort(value);
  };

  return (
    <KeyboardAwareScrollView className="flex-1 bg-neutral-50" contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }}>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button testID="sourcing-add" label="Add supplier" onPress={() => router.push("/account/sourcing/new")} />
        </View>
        <View className="flex-1">
          <Button testID="sourcing-compare" label="Compare prices" variant="secondary" onPress={() => router.push("/account/sourcing/compare")} />
        </View>
      </View>

      <TextInput
        testID="sourcing-search"
        accessibilityLabel="Search suppliers"
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={() => setApplied({ search: search.trim(), product: product.trim() })}
        returnKeyType="search"
        placeholder="Name, supplier ID, owner, city or phone"
        placeholderTextColor="#a3a3a3"
        className="rounded-lg border border-neutral-300 bg-white px-4 py-3 text-base"
      />
      <TextInput
        testID="sourcing-product"
        accessibilityLabel="Product"
        value={product}
        onChangeText={setProduct}
        onSubmitEditing={() => setApplied({ search: search.trim(), product: product.trim() })}
        returnKeyType="search"
        placeholder="Product"
        placeholderTextColor="#a3a3a3"
        className="rounded-lg border border-neutral-300 bg-white px-4 py-3 text-base"
      />
      <View className="flex-row flex-wrap gap-2">
        {SOURCE_CATEGORIES.map((key) => (
          <Chip
            key={key}
            testID={`sourcing-category-${key}`}
            label={`${SOURCE_CATEGORY_LABEL[key]} (${data?.categoryCounts[key] ?? 0})`}
            selected={category === key}
            onPress={() => setCategory(category === key ? null : key)}
          />
        ))}
      </View>
      <Text className="text-sm text-neutral-700">Sort by</Text>
      <View className="flex-row flex-wrap gap-2">
        {SORTS.map((option) => (
          <Chip key={option.value} testID={`sourcing-sort-${option.value}`} label={option.label} selected={sort === option.value} onPress={() => void pickSort(option.value)} />
        ))}
      </View>
      {geo.locating ? <Text className="text-sm text-neutral-500">Finding your location…</Text> : null}
      {geo.error ? <Text className="text-sm text-red-600">{geo.error}</Text> : null}
      {error ? <Text className="text-sm text-red-600">{error.message}</Text> : null}

      {isFetching && sources.length === 0 ? <ActivityIndicator /> : null}
      {!isFetching && sources.length === 0 ? (
        <Text testID="sourcing-empty" className="py-6 text-center text-neutral-500">
          No suppliers match.
        </Text>
      ) : null}

      {sources.map((source) => (
        <SourceCard key={source.id} source={source} />
      ))}

      {data && data.total > sources.length ? (
        <Button testID="sourcing-more" label={`Show more (${sources.length} of ${data.total})`} variant="secondary" onPress={() => setPageSize((n) => Math.min(100, n + PAGE))} />
      ) : null}
    </KeyboardAwareScrollView>
  );
}

function SourceCard({ source }: { source: SourceListItem }) {
  return (
    <View testID="source-card" className="gap-2 rounded-2xl bg-white p-4 shadow-sm">
      <Link href={{ pathname: "/account/sourcing/[id]", params: { id: source.id } }} asChild>
        <Pressable accessibilityRole="button" className="gap-1">
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-base font-semibold text-neutral-900">{source.name}</Text>
            <Text className="text-xs text-neutral-500">{STATUS_LABEL[source.status]}</Text>
          </View>
          <Text className="text-xs font-semibold text-neutral-500">{source.code}</Text>
          <Text className="text-sm text-neutral-600">
            {source.ownerName} · {source.city}, {source.state}
            {source.distanceKm !== null ? ` · ${source.distanceKm} km` : ""}
          </Text>
          {source.categories.length > 0 ? (
            <Text className="text-xs text-neutral-500">{source.categories.map((key) => SOURCE_CATEGORY_LABEL[key]).join(", ")}</Text>
          ) : null}
          {source.offerings.slice(0, 3).map((offering) => (
            <Text key={offering.id} className="text-sm text-neutral-800">
              {offering.productName}
              {offering.currentPricePaise !== null ? ` · ${formatPaise(offering.currentPricePaise)}/${offering.unit}` : ""}
            </Text>
          ))}
          <View className="flex-row items-center justify-between">
            <Stars rating={source.bestQuality} />
            <Text className="font-semibold text-neutral-900">{source.lowestPricePaise !== null ? `from ${formatPaise(source.lowestPricePaise)}` : ""}</Text>
          </View>
        </Pressable>
      </Link>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button testID="source-call" label="Call" variant="secondary" onPress={() => void Linking.openURL(telUrl(source.phone))} />
        </View>
        <View className="flex-1">
          <Button
            testID="source-maps"
            label="Map"
            variant="secondary"
            onPress={() => void Linking.openURL(mapsUrl(source.latitude, source.longitude, `${source.address}, ${source.city}, ${source.state} ${source.pincode}`))}
          />
        </View>
      </View>
    </View>
  );
}
