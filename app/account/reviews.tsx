import { ActivityIndicator, FlatList, Image, Pressable, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { reviewAge } from "@geekbase-labs/shared-types";

import { SignInRequired } from "../../src/components/account/sign-in-required";
import { listMyReviews } from "../../src/lib/review-api";

export default function MyReviewsScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "My reviews" }} />
      <MyReviews />
    </SignInRequired>
  );
}

// Every review the shopper has written, newest first. Editing happens on the
// product's own screen, where the form already lives, so each row opens it.
function MyReviews() {
  const query = useQuery({ queryKey: ["reviews", "mine"], queryFn: listMyReviews });

  if (query.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator />
      </View>
    );
  }
  if (query.isError) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-sm text-red-600">{query.error.message}</Text>
      </View>
    );
  }

  const items = query.data ?? [];
  if (items.length === 0) {
    return (
      <View testID="my-reviews-empty" className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-lg font-semibold text-neutral-900">No reviews yet</Text>
        <Text className="mt-1 text-center text-sm text-neutral-500">
          Once an order is delivered, you can rate it from the product page.
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      className="bg-white"
      data={items}
      keyExtractor={(item) => item.review.id}
      renderItem={({ item: { review, product } }) => (
        <Pressable
          testID="my-review-row"
          disabled={!product}
          onPress={() => product && router.push(`/product/${product.slug}`)}
          className="flex-row gap-3 border-b border-neutral-100 px-4 py-4"
        >
          <View className="h-16 w-16 overflow-hidden rounded-lg bg-neutral-100">
            {product?.imageUrl ? (
              <Image source={{ uri: product.imageUrl }} className="h-full w-full" resizeMode="cover" />
            ) : null}
          </View>
          <View className="flex-1 gap-1">
            <View className="flex-row items-center gap-2">
              <View
                className={`rounded px-1.5 py-0.5 ${
                  review.rating >= 4 ? "bg-emerald-600" : review.rating === 3 ? "bg-amber-500" : "bg-red-500"
                }`}
              >
                <Text className="text-xs font-bold text-white">{review.rating} ★</Text>
              </View>
              <Text className="text-sm text-neutral-500">{reviewAge(review.createdAt)}</Text>
            </View>
            <Text numberOfLines={1} className="font-medium text-neutral-900">
              {product?.name ?? "This product is no longer sold"}
            </Text>
            {review.text ? <Text className="text-sm text-neutral-700">{review.text}</Text> : null}
          </View>
        </Pressable>
      )}
    />
  );
}
