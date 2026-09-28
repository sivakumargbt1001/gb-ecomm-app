import { Pressable, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";

import { formatPaise } from "../../src/lib/catalog-api";
import { useTrackEvent } from "../../src/lib/use-track-event";

export default function OrderConfirmationScreen() {
  const { orderId, total, razorpayOrderId, paid } = useLocalSearchParams<{
    orderId: string;
    total: string;
    razorpayOrderId: string;
    paid?: string;
  }>();
  const isPaid = paid === "1";

  const totalInPaise = Number(total);
  useTrackEvent(
    "order_placed",
    {
      ...(orderId ? { orderId } : {}),
      ...(Number.isFinite(totalInPaise) ? { valueInPaise: totalInPaise } : {}),
    },
    Boolean(orderId),
  );

  return (
    <>
      <Stack.Screen
        options={{ title: "Order Confirmed", headerBackVisible: false }}
      />
      <View
        className="flex-1 items-center justify-center bg-white px-6"
        testID="order-confirmation"
      >
        <View className="w-full max-w-sm items-center gap-6 rounded-2xl border border-neutral-200 p-8">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <Text className="text-3xl">✓</Text>
          </View>

          <View className="items-center gap-2">
            <Text className="text-2xl font-bold text-neutral-900">
              Thank you!
            </Text>
            <Text className="text-center text-sm text-neutral-500">
              {isPaid
                ? "Your order has been placed successfully."
                : "Your order is placed, but we haven't received payment yet."}
            </Text>
          </View>

          <View className="w-full gap-3 rounded-lg bg-neutral-50 p-4">
            <View className="flex-row justify-between">
              <Text className="text-sm text-neutral-500">Order ID</Text>
              <Text className="text-sm font-medium text-neutral-900">
                {orderId?.slice(0, 8)}...
              </Text>
            </View>
            {total ? (
              <View className="flex-row justify-between">
                <Text className="text-sm text-neutral-500">Total</Text>
                <Text className="text-sm font-medium text-neutral-900">
                  {formatPaise(Number(total))}
                </Text>
              </View>
            ) : null}
            {razorpayOrderId ? (
              <View className="flex-row justify-between">
                <Text className="text-sm text-neutral-500">Payment Ref</Text>
                <Text className="text-sm font-medium text-neutral-900">
                  {razorpayOrderId.slice(0, 16)}...
                </Text>
              </View>
            ) : null}
            <View className="flex-row justify-between">
              <Text className="text-sm text-neutral-500">Status</Text>
              <Text
                className={`text-sm font-medium ${isPaid ? "text-green-700" : "text-amber-600"}`}
              >
                {isPaid ? "Payment Received" : "Payment Pending"}
              </Text>
            </View>
          </View>

          {!isPaid && orderId ? (
            <Pressable
              onPress={() => router.replace(`/order/${orderId}`)}
              className="w-full items-center rounded-lg border border-black py-3"
              testID="complete-payment-later"
            >
              <Text className="font-semibold text-neutral-900">Complete payment</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => router.replace("/(tabs)")}
            className="w-full items-center rounded-lg bg-black py-3"
            testID="continue-shopping"
          >
            <Text className="font-semibold text-white">Continue Shopping</Text>
          </Pressable>
        </View>
      </View>
    </>
  );
}
