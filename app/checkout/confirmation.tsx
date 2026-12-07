import { useEffect, useState } from "react";
import { ActivityIndicator, Animated, Easing, Image, Pressable, ScrollView, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { awaitsPayment } from "@geekbase-labs/shared-types";

import { OffersPrompt } from "../../src/components/offers-prompt";
import { formatPaise } from "../../src/lib/catalog-api";
import { orderPaidByGiftCard } from "../../src/lib/gift-cards";
import { getOrder } from "../../src/lib/order-api";
import { orderKey, useBuyAgain, usePayOrder } from "../../src/lib/use-orders";
import { useTrackEvent } from "../../src/lib/use-track-event";

type Outcome = "paid" | "processing" | "delayed" | "failed";

const POLL_MS = 3000;
// How long to wait for the payment webhook before saying it is taking a while.
const PROCESSING_TIMEOUT_MS = 60_000;

const TONE: Record<
  Outcome,
  { icon: keyof typeof Ionicons.glyphMap; ring: string; bg: string; color: string }
> = {
  paid: { icon: "checkmark", ring: "bg-green-50", bg: "bg-green-500", color: "#FFFFFF" },
  processing: { icon: "time-outline", ring: "bg-amber-50", bg: "bg-amber-400", color: "#FFFFFF" },
  delayed: { icon: "time-outline", ring: "bg-amber-50", bg: "bg-amber-400", color: "#FFFFFF" },
  failed: { icon: "close", ring: "bg-red-50", bg: "bg-red-500", color: "#FFFFFF" },
};

const COPY: Record<Outcome, { title: string; body: string }> = {
  paid: {
    title: "Thank you!",
    body: "Your payment was received and your order is confirmed.",
  },
  processing: {
    title: "Confirming your payment",
    body: "We're waiting for your bank to confirm. This usually takes a few seconds.",
  },
  delayed: {
    title: "Still confirming",
    body: "Your bank is taking longer than usual. If money was deducted, your order will update on its own. You can check it under Orders.",
  },
  failed: {
    title: "Payment failed",
    body: "Your payment didn't go through and you haven't been charged for this order.",
  },
};

// Pops the status badge in and fades the card up, so the result reads as an
// answer to what the shopper just did rather than as a page swap.
function useEntrance(key: string) {
  // Held in state with a lazy initialiser, so one value lives as long as the screen
  // without reading a ref while rendering.
  const [scale] = useState(() => new Animated.Value(0.6));
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    scale.setValue(0.6);
    fade.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
      Animated.timing(fade, {
        toValue: 1,
        duration: 350,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [key, scale, fade]);
  return { scale, fade };
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-sm text-neutral-500">{label}</Text>
      <Text className={`text-sm font-semibold ${tone ?? "text-neutral-900"}`}>{value}</Text>
    </View>
  );
}

export default function OrderConfirmationScreen() {
  const { orderId, total, razorpayOrderId, paid, message } = useLocalSearchParams<{
    orderId: string;
    total: string;
    razorpayOrderId: string;
    paid?: string;
    message?: string;
  }>();

  // What the payment sheet reported. It is only a hint: the order turns paid
  // when Razorpay's webhook reaches the server, and that is what decides the
  // tick. A "success" the server never confirms must not read as one.
  const [clientPaid, setClientPaid] = useState(paid === "1");
  const [clientMessage, setClientMessage] = useState<string | null>(message ?? null);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  const orderQuery = useQuery({
    queryKey: orderKey(orderId ?? ""),
    queryFn: () => getOrder(orderId!),
    enabled: Boolean(orderId),
    refetchInterval: (query) => {
      const order = query.state.data;
      if (order?.paymentStatus === "paid") return false;
      return clientPaid ? POLL_MS : false;
    },
  });
  const order = orderQuery.data ?? null;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const serverPaid = order?.paymentStatus === "paid";
  // An order with no Razorpay order to wait on, a ₹0 order or one a gift card
  // covers in full, is placed already paid and goes through checkout with paid=1.
  const outcome: Outcome = serverPaid
    ? "paid"
    : clientPaid && order?.paymentStatus !== "failed"
      ? now - startedAt > PROCESSING_TIMEOUT_MS
        ? "delayed"
        : !razorpayOrderId
          ? "paid"
          : "processing"
      : "failed";

  const giftCardSplit = order ? orderPaidByGiftCard(order) : null;
  const totalInPaise = Number(total);
  useTrackEvent(
    "order_placed",
    {
      ...(orderId ? { orderId } : {}),
      ...(Number.isFinite(totalInPaise) ? { valueInPaise: totalInPaise } : {}),
    },
    Boolean(orderId) && outcome === "paid",
  );

  const payOrder = usePayOrder();
  const retry = () => {
    if (!order) return;
    setClientMessage(null);
    payOrder.mutate(order, {
      onSuccess: (result) => {
        if (result.paid) setClientPaid(true);
        else setClientMessage(result.message);
      },
    });
  };

  // The cart was emptied when the order was placed; this puts its items back
  // so they can be changed, and the unpaid order simply expires.
  // useBuyAgain also puts the refilled bag into the cart cache, so the Cart tab
  // shows the items at once instead of its stale empty copy.
  const buyAgain = useBuyAgain();
  const backToCart = {
    isPending: buyAgain.isPending,
    mutate: () =>
      buyAgain.mutate(orderId!, { onSettled: () => router.replace("/(tabs)/cart") }),
  };

  const tone = TONE[outcome];
  const copy = COPY[outcome];
  const { scale, fade } = useEntrance(outcome);
  const canRetry = outcome === "failed" && (order ? awaitsPayment(order) : false);
  const busy = payOrder.isPending || backToCart.isPending;
  const failureDetail =
    clientMessage ?? (payOrder.isError ? payOrder.error.message : null);

  return (
    <>
      <Stack.Screen
        options={{
          title: outcome === "failed" ? "Payment" : "Order Confirmed",
          headerBackVisible: false,
        }}
      />
      <ScrollView
        className="flex-1 bg-neutral-50"
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }}
        testID="order-confirmation"
      >
        <Animated.View
          style={{ opacity: fade }}
          className="w-full max-w-sm items-center gap-6 self-center rounded-3xl bg-white p-8 shadow-sm"
        >
          <Animated.View
            style={{ transform: [{ scale }] }}
            className={`h-28 w-28 items-center justify-center rounded-full ${tone.ring}`}
            testID={`status-${outcome}`}
          >
            <View className={`h-20 w-20 items-center justify-center rounded-full ${tone.bg}`}>
              {outcome === "processing" ? (
                <ActivityIndicator color={tone.color} size="large" />
              ) : (
                <Ionicons name={tone.icon} size={44} color={tone.color} />
              )}
            </View>
          </Animated.View>

          <View className="items-center gap-2">
            <Text className="text-center text-2xl font-bold text-neutral-900">{copy.title}</Text>
            <Text className="text-center text-sm leading-5 text-neutral-500">{copy.body}</Text>
            {outcome === "failed" && failureDetail ? (
              <View className="mt-1 rounded-lg bg-red-50 px-3 py-2">
                <Text className="text-center text-xs text-red-700">{failureDetail}</Text>
              </View>
            ) : null}
          </View>

          {order && order.items.length > 0 ? (
            <View className="w-full gap-3" testID="confirmation-items">
              {order.items.map((item) => {
                const open = item.productSlug
                  ? () => router.push(`/product/${item.productSlug}`)
                  : undefined;
                return (
                  <Pressable
                    key={item.id}
                    onPress={open}
                    disabled={!open}
                    className="flex-row items-center gap-3 active:opacity-70"
                    accessibilityRole={open ? "link" : undefined}
                    accessibilityLabel={item.name}
                  >
                    {item.imageUrl ? (
                      <Image
                        source={{ uri: item.imageUrl }}
                        className="h-14 w-14 rounded-lg bg-neutral-100"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="h-14 w-14 items-center justify-center rounded-lg bg-neutral-100">
                        <Ionicons name="image-outline" size={20} color="#9ca3af" />
                      </View>
                    )}
                    <View className="flex-1">
                      <Text
                        numberOfLines={2}
                        className={`text-sm font-medium text-neutral-900 ${open ? "underline" : ""}`}
                      >
                        {item.name}
                      </Text>
                      <Text className="text-xs text-neutral-500">Qty {item.quantity}</Text>
                    </View>
                    <Text className="text-sm font-semibold text-neutral-900">
                      {formatPaise(item.unitPriceInPaise * item.quantity)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <View className="w-full gap-3 rounded-2xl bg-neutral-50 p-4">
            <Row label="Order ID" value={orderId ? `#${orderId.slice(0, 8)}` : "—"} />
            {order || total ? (
              <Row
                label={outcome === "failed" && giftCardSplit ? "Amount due" : "Amount"}
                value={formatPaise(
                  order
                    ? outcome === "failed" && giftCardSplit
                      ? giftCardSplit.chargedInPaise
                      : order.totalInPaise
                    : Number(total),
                )}
              />
            ) : null}
            {giftCardSplit && outcome !== "failed" ? (
              <Row
                label="Paid by gift card"
                value={`−${formatPaise(giftCardSplit.giftCardInPaise)}`}
              />
            ) : null}
            {razorpayOrderId ? (
              <Row label="Payment ref" value={`${razorpayOrderId.slice(0, 16)}…`} />
            ) : null}
            <Row
              label="Status"
              value={
                outcome === "paid"
                  ? "Paid"
                  : outcome === "failed"
                    ? "Payment failed"
                    : "Confirming payment"
              }
              tone={
                outcome === "paid"
                  ? "text-green-700"
                  : outcome === "failed"
                    ? "text-red-600"
                    : "text-amber-600"
              }
            />
          </View>

          {outcome === "paid" ? <OffersPrompt /> : null}

          {outcome === "failed" ? (
            <View className="w-full gap-3">
              {canRetry ? (
                <Pressable
                  onPress={retry}
                  disabled={busy}
                  className="w-full flex-row items-center justify-center gap-2 rounded-xl bg-orange-500 py-3.5 active:opacity-80 disabled:opacity-50"
                  testID="retry-payment"
                >
                  {payOrder.isPending ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Ionicons name="refresh" size={18} color="#FFFFFF" />
                  )}
                  <Text className="font-semibold text-white">Retry Payment</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => backToCart.mutate()}
                disabled={busy || !orderId}
                className="w-full flex-row items-center justify-center gap-2 rounded-xl border border-neutral-300 py-3.5 active:bg-neutral-100 disabled:opacity-50"
                testID="back-to-cart"
              >
                <Ionicons name="bag-outline" size={18} color="#111111" />
                <Text className="font-semibold text-neutral-900">Back to Cart</Text>
              </Pressable>
              {orderId ? (
                <Pressable onPress={() => router.replace(`/order/${orderId}`)} className="items-center py-1">
                  <Text className="text-sm text-neutral-500">View order</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View className="w-full gap-3">
              {orderId && outcome !== "processing" ? (
                <Pressable
                  onPress={() => router.replace(`/order/${orderId}`)}
                  className="w-full items-center rounded-xl border border-neutral-300 py-3.5 active:bg-neutral-100"
                  testID="view-order"
                >
                  <Text className="font-semibold text-neutral-900">View order</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => router.replace("/(tabs)")}
                className="w-full items-center rounded-xl bg-orange-500 py-3.5 active:opacity-80"
                testID="continue-shopping"
              >
                <Text className="font-semibold text-white">Continue Shopping</Text>
              </Pressable>
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </>
  );
}
