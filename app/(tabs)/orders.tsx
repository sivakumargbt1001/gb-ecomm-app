import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Link, router } from "expo-router";
import { awaitsPayment, refundNotice, type Order } from "@geekbase-labs/shared-types";

import { formatPaise } from "../../src/lib/catalog-api";
import { useAuthStore } from "../../src/lib/auth-store";
import {
  filterOrders,
  formatOrderDate,
  ORDER_FILTERS,
  orderItemCount,
  orderStatusLabel,
  type OrderFilter,
} from "../../src/lib/order-status";
import { useBuyAgain, useOrders } from "../../src/lib/use-orders";
import { PointsSummary } from "../../src/components/loyalty/points-summary";
import { CompletePaymentButton } from "../../src/components/orders/complete-payment-button";
import { useOrdersOpen } from "../../src/lib/site-theme-context";

function OrderRow({ order }: { order: Order }) {
  const buyAgain = useBuyAgain();
  const ordersOpen = useOrdersOpen();
  const count = orderItemCount(order);
  const refund = refundNotice(order);

  return (
    <View
      className="border-b border-neutral-100 px-4 py-4"
      testID="order-row"
    >
      <Pressable onPress={() => router.push(`/order/${order.id}`)}>
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-medium text-neutral-900">
            Order #{order.id.slice(0, 8)}
          </Text>
          <Text className="text-base font-semibold text-neutral-900">
            {formatPaise(order.totalInPaise)}
          </Text>
        </View>
        <Text className="mt-1 text-sm text-neutral-500">
          {formatOrderDate(order.createdAt)} · {count}{" "}
          {count === 1 ? "item" : "items"}
        </Text>
        <Text className="mt-1 text-sm font-medium text-neutral-700">
          {orderStatusLabel(order.status)}
        </Text>
        {refund ? (
          <Text className="mt-1 text-sm font-medium text-sky-800" testID="order-row-refund">
            {refund.title}
          </Text>
        ) : null}
      </Pressable>

      {awaitsPayment(order) ? (
        <View className="mt-3">
          <CompletePaymentButton order={order} />
        </View>
      ) : null}

      <View className="mt-3 flex-row items-center gap-3">
        {ordersOpen ? (
          <Pressable
            onPress={() =>
              buyAgain.mutate(order.id, {
                onSuccess: () => router.push("/(tabs)/cart"),
              })
            }
            disabled={buyAgain.isPending}
            className="rounded-lg border border-neutral-300 px-4 py-2"
            testID="buy-again"
          >
            <Text className="text-sm font-medium text-neutral-800">
              {buyAgain.isPending ? "Adding..." : "Buy again"}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => router.push(`/order/${order.id}`)}
          className="rounded-lg bg-black px-4 py-2"
          testID="view-order"
        >
          <Text className="text-sm font-semibold text-white">View order</Text>
        </Pressable>
      </View>

      {buyAgain.isError ? (
        <Text className="mt-2 text-xs text-red-600">
          {buyAgain.error.message}
        </Text>
      ) : null}
    </View>
  );
}

export default function OrdersScreen() {
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const { orders, isLoading, error } = useOrders(Boolean(user));
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [query, setQuery] = useState("");

  if (status === "loading") {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator />
      </View>
    );
  }

  if (!user) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-lg font-semibold text-neutral-900">
          Sign in to see your orders
        </Text>
        <Text className="mt-1 text-center text-sm text-neutral-500">
          Your order history and delivery tracking live here.
        </Text>
        <Link href="/(auth)/login" asChild>
          <Pressable className="mt-6 rounded-lg bg-black px-8 py-3">
            <Text className="font-semibold text-white">Log In</Text>
          </Pressable>
        </Link>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator />
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-sm text-red-600" testID="orders-error">
          {error.message}
        </Text>
      </View>
    );
  }

  if (orders.length === 0) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-lg font-semibold text-neutral-900">
          No orders yet
        </Text>
        <Text className="mt-1 text-sm text-neutral-500">
          Anything you buy will show up here.
        </Text>
        <Pressable
          onPress={() => router.navigate("/(tabs)")}
          className="mt-6 rounded-lg bg-black px-8 py-3"
        >
          <Text className="font-semibold text-white">Browse Products</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white" testID="orders-screen">
      <FlatList
        data={filterOrders(orders, filter, query)}
        keyExtractor={(order) => order.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text className="mt-10 text-center text-neutral-500" testID="orders-no-match">
            No orders match.
          </Text>
        }
        ListHeaderComponent={
          <View>
            <PointsSummary />
            <View className="gap-3 px-4 pb-3 pt-3">
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search by order number or product"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                className="h-10 rounded-lg border border-neutral-300 px-3 text-sm text-neutral-900"
                testID="orders-search"
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {ORDER_FILTERS.map((f) => (
                    <Pressable
                      key={f.value}
                      onPress={() => setFilter(f.value)}
                      className={`rounded-full border px-4 py-1.5 ${
                        filter === f.value ? "border-black bg-black" : "border-neutral-300"
                      }`}
                    >
                      <Text
                        className={`text-sm font-medium ${
                          filter === f.value ? "text-white" : "text-neutral-800"
                        }`}
                      >
                        {f.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>
        }
        renderItem={({ item }) => <OrderRow order={item} />}
      />
    </View>
  );
}
