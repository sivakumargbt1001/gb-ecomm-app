import { Alert, Pressable, Text, View } from "react-native";
import { canShopperCancel, type Order } from "@geekbase-labs/shared-types";

import { useCancelOrder } from "../../lib/use-orders";

// Shown only while the order can still be stopped, before it ships. Asks once
// with a native confirmation, saying what happens to the money.
export function CancelOrderButton({ order }: { order: Order }) {
  const cancel = useCancelOrder();

  if (!canShopperCancel(order)) return null;

  const paid = order.status === "paid";
  const ask = () =>
    Alert.alert(
      "Cancel this order?",
      paid
        ? "Your payment will be refunded to the original payment method once the store confirms it."
        : "This order has not been paid for, so nothing will be charged.",
      [
        { text: "Keep order", style: "cancel" },
        { text: "Yes, cancel", style: "destructive", onPress: () => cancel.mutate(order.id) },
      ],
    );

  return (
    <View>
      <Pressable
        onPress={ask}
        disabled={cancel.isPending}
        className="items-center rounded-lg border border-red-300 py-4 disabled:opacity-50"
        testID="cancel-order"
      >
        <Text className="text-base font-semibold text-red-600">
          {cancel.isPending ? "Cancelling..." : "Cancel order"}
        </Text>
      </Pressable>
      {cancel.isError ? (
        <Text className="mt-2 text-xs text-red-600">{cancel.error.message}</Text>
      ) : null}
    </View>
  );
}
