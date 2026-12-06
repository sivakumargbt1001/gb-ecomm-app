import { Pressable, Text, View } from "react-native";
import type { Order } from "@geekbase-labs/shared-types";

import { useOrdersOpen } from "../../lib/site-theme-context";
import { usePayOrder } from "../../lib/use-orders";
import { OrdersPausedNote } from "../cart/orders-paused-note";

// Reopens Razorpay for an order whose payment was abandoned or failed. The
// order and its price are already fixed, so this pays exactly what was placed.
export function CompletePaymentButton({ order }: { order: Order }) {
  const pay = usePayOrder();
  const outcome = pay.data;
  const message = pay.isError
    ? pay.error.message
    : outcome && !outcome.paid
      ? outcome.message
      : outcome?.paid
        ? "Payment received. Your order will update in a moment."
        : null;
  const ordersOpen = useOrdersOpen();

  if (!ordersOpen) return <OrdersPausedNote className="text-xs" />;

  return (
    <View className="gap-1">
      <Pressable
        onPress={() => pay.mutate(order)}
        disabled={pay.isPending}
        accessibilityRole="button"
        className="items-center rounded-lg bg-orange-500 px-4 py-2"
        testID="complete-payment"
      >
        <Text className="text-sm font-semibold text-white">
          {pay.isPending ? "Opening payment..." : "Complete payment"}
        </Text>
      </Pressable>
      {message ? (
        <Text
          className={`text-xs ${outcome?.paid ? "text-green-700" : "text-red-600"}`}
          accessibilityRole="alert"
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}
