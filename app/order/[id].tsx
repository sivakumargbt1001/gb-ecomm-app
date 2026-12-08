import {
  ActivityIndicator,
  Linking,
  Pressable,
  Text,
  View,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import type { OrderLineItem } from "@geekbase-labs/shared-types";
import {
  awaitsPayment,
  formatPhone,
  includedGstInPaise,
  refundNotice,
} from "@geekbase-labs/shared-types";

import { CompletePaymentButton } from "../../src/components/orders/complete-payment-button";
import { useOrdersOpen } from "../../src/lib/site-theme-context";
import { OrderInvoices } from "../../src/components/orders/order-invoices";
import { OrderItemReview } from "../../src/components/orders/order-item-review";
import { ShipmentTimelines } from "../../src/components/orders/shipment-timelines";
import { formatPaise } from "../../src/lib/catalog-api";
import { useAuthStore } from "../../src/lib/auth-store";
import { orderPaidByGiftCard } from "../../src/lib/gift-cards";
import {
  formatOrderDate,
  orderStatusLabel,
  orderTimeline,
  type TimelineStep,
} from "../../src/lib/order-status";
import { CancelOrderButton } from "../../src/components/orders/cancel-order-button";
import { OrderHelp } from "../../src/components/orders/order-help";
import { ReturnRequest } from "../../src/components/orders/return-request";
import { useBuyAgain, useOrder, useOrderShipments } from "../../src/lib/use-orders";
import { KeyboardAwareScrollView } from "../../src/components/ui/keyboard-aware-scroll-view";

function TimelineRow({ step }: { step: TimelineStep }) {
  const cancelled = step.status === "cancelled";

  return (
    <View className="flex-row items-center gap-3 py-2" testID={`timeline-${step.state}`}>
      <View
        className={
          step.state === "upcoming"
            ? "h-6 w-6 rounded-full border border-neutral-300"
            : cancelled
              ? "h-6 w-6 rounded-full bg-red-600"
              : "h-6 w-6 rounded-full bg-orange-500"
        }
      />
      <Text
        className={
          step.state === "upcoming"
            ? "text-sm text-neutral-400"
            : "text-sm font-medium text-neutral-900"
        }
      >
        {step.label}
      </Text>
    </View>
  );
}

function LineItem({ item, delivered }: { item: OrderLineItem; delivered: boolean }) {
  const options = Object.values(item.customOptionValues);

  return (
    <View
      className="flex-row items-start justify-between border-b border-neutral-100 py-3"
      testID="order-item"
    >
      <View className="flex-1 pr-3">
        <Text className="text-base font-medium text-neutral-900">{item.name}</Text>
        <Text className="mt-0.5 text-sm text-neutral-500">
          {item.quantity} × {formatPaise(item.unitPriceInPaise)}
        </Text>
        {options.length > 0 ? (
          <Text className="mt-0.5 text-xs text-neutral-400">
            {options.join(", ")}
          </Text>
        ) : null}
        {delivered ? <OrderItemReview productId={item.productId} /> : null}
      </View>
      <Text className="text-base font-semibold text-neutral-900">
        {formatPaise(item.unitPriceInPaise * item.quantity)}
      </Text>
    </View>
  );
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthStore((state) => state.user);
  const { order, isLoading, error } = useOrder(id, Boolean(user) && Boolean(id));
  const { shipments } = useOrderShipments(id, Boolean(user) && Boolean(id));
  const buyAgain = useBuyAgain();
  const ordersOpen = useOrdersOpen();

  if (!user) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Stack.Screen options={{ headerShown: true, title: "Order" }} />
        <Text className="text-lg font-semibold text-neutral-900">
          Sign in to see this order
        </Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <Stack.Screen options={{ headerShown: true, title: "Order" }} />
        <ActivityIndicator />
      </View>
    );
  }

  if (error || !order) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Stack.Screen options={{ headerShown: true, title: "Order" }} />
        <Text className="text-sm text-red-600" testID="order-error">
          {error?.message ?? "Order not found"}
        </Text>
        <Pressable
          onPress={() => router.navigate("/(tabs)/orders")}
          className="mt-6 rounded-lg bg-orange-500 px-8 py-3"
        >
          <Text className="font-semibold text-white">Back to orders</Text>
        </Pressable>
      </View>
    );
  }

  const address = order.shippingAddress;
  const gst = includedGstInPaise(order);
  const refund = refundNotice(order);
  const giftCardSplit = orderPaidByGiftCard(order);

  return (
    <KeyboardAwareScrollView className="flex-1 bg-neutral-50" testID="order-detail">
      <Stack.Screen
        options={{ headerShown: true, title: `Order #${order.id.slice(0, 8)}` }}
      />

      <View className="mx-4 mb-3 mt-4 rounded-2xl bg-[#0b1f5c] p-4">
        <Text className="text-sm text-orange-200">
          Placed {formatOrderDate(order.createdAt)}
        </Text>
        <Text className="mt-1 text-xl font-extrabold text-white">
          {orderStatusLabel(order.status)}
        </Text>
      </View>

      {awaitsPayment(order) ? (
        <View
          className="mx-4 mb-4 gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
          testID="payment-pending"
        >
          <View className="gap-1">
            <Text className="font-semibold text-amber-950">Payment pending</Text>
            <Text className="text-sm text-amber-900">
              {order.paymentStatus === "failed"
                ? "Your last payment didn't go through. Pay now to confirm this order."
                : "We haven't received payment for this order yet. Pay now to confirm it."}
            </Text>
          </View>
          <CompletePaymentButton order={order} />
        </View>
      ) : null}

      {refund ? (
        <View
          className="mx-4 mb-4 gap-1 rounded-xl border border-sky-300 bg-sky-50 p-4"
          testID="order-refund"
        >
          <Text className="font-semibold text-sky-950">{refund.title}</Text>
          <Text className="text-sm text-sky-900">{refund.body}</Text>
        </View>
      ) : null}

      <View className="mx-4 mb-3 rounded-2xl bg-white p-4 shadow-sm" testID="order-timeline">
        {orderTimeline(order.status).map((step) => (
          <TimelineRow key={step.status} step={step} />
        ))}
      </View>

      <ShipmentTimelines shipments={shipments} />

      <OrderInvoices orderId={order.id} />

      {/* Orders shipped before Delhivery carry a hand-typed courier and link;
          new ones name Delhivery with no link, and track above instead. */}
      {order.trackingLink ? (
        <View
          className="mx-4 mb-3 rounded-2xl bg-white p-4 shadow-sm"
          testID="order-tracking"
        >
          <Text className="text-base font-semibold text-neutral-900">Shipment</Text>
          {order.courierName ? (
            <Text className="mt-1 text-sm text-neutral-600">
              Courier: {order.courierName}
            </Text>
          ) : null}
          {order.trackingLink ? (
            <Pressable
              onPress={() => Linking.openURL(order.trackingLink as string)}
              className="mt-3 self-start rounded-lg border border-neutral-300 px-4 py-2"
              testID="track-shipment"
            >
              <Text className="text-sm font-medium text-neutral-800">
                Track shipment
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View className="mx-4 mb-3 rounded-2xl bg-white p-4 shadow-sm">
        <Text className="mb-2 text-base font-semibold text-neutral-900">Items</Text>
        {order.items.map((item) => (
          <LineItem
            key={item.id}
            item={item}
            delivered={order.status === "delivered"}
          />
        ))}
        {order.loyaltyDiscountInPaise > 0 ? (
          <View className="flex-row items-center justify-between pt-3">
            <Text className="text-sm text-neutral-600">
              Points ({order.loyaltyPointsRedeemed})
            </Text>
            <Text className="text-sm text-neutral-900" testID="order-points">
              −{formatPaise(order.loyaltyDiscountInPaise)}
            </Text>
          </View>
        ) : null}
        <View className="flex-row items-center justify-between pt-3">
          <Text className="text-sm text-neutral-600">Delivery</Text>
          <Text className="text-sm text-neutral-900" testID="order-delivery-fee">
            {order.deliveryFeeInPaise > 0 ? formatPaise(order.deliveryFeeInPaise) : "Free"}
          </Text>
        </View>
        <View className="flex-row items-center justify-between pt-3">
          <Text className="text-base font-semibold text-neutral-900">Total</Text>
          <Text className="text-base font-semibold text-neutral-900" testID="order-total">
            {formatPaise(order.totalInPaise)}
          </Text>
        </View>
        {giftCardSplit ? (
          <>
            <View className="flex-row items-center justify-between pt-2">
              <Text className="text-sm text-neutral-600">Paid by gift card</Text>
              <Text className="text-sm text-neutral-900" testID="order-gift-card">
                −{formatPaise(giftCardSplit.giftCardInPaise)}
              </Text>
            </View>
            <View className="flex-row items-center justify-between pt-2">
              <Text className="text-sm text-neutral-600">Charged to your payment method</Text>
              <Text className="text-sm text-neutral-900" testID="order-charged">
                {formatPaise(giftCardSplit.chargedInPaise)}
              </Text>
            </View>
          </>
        ) : null}
        {/* Prices already include GST: this names the tax inside the total,
            the same figure the invoices break down. */}
        <Text className="pt-1 text-right text-xs text-neutral-500" testID="order-gst">
          {gst === null ? "Inclusive of all taxes" : `Includes ${formatPaise(gst)} GST`}
        </Text>
      </View>

      <View className="mx-4 mb-3 rounded-2xl bg-white p-4 shadow-sm">
        <Text className="mb-2 text-base font-semibold text-neutral-900">
          Shipping to
        </Text>
        <Text className="text-sm text-neutral-900">{address.fullName}</Text>
        <Text className="text-sm text-neutral-600">{address.line1}</Text>
        {address.line2 ? (
          <Text className="text-sm text-neutral-600">{address.line2}</Text>
        ) : null}
        <Text className="text-sm text-neutral-600">
          {address.city}, {address.state} {address.postalCode}
        </Text>
        <Text className="text-sm text-neutral-600">{address.country}</Text>
        <Text className="text-sm text-neutral-600">{formatPhone(address.phone)}</Text>
      </View>

      <ReturnRequest order={order} />

      <OrderHelp order={order} />

      <View className="gap-3 px-4 pb-10 pt-2">
        <CancelOrderButton order={order} />
        {ordersOpen ? (
          <Pressable
            onPress={() =>
              buyAgain.mutate(order.id, {
                onSuccess: () => router.push("/(tabs)/cart"),
              })
            }
            disabled={buyAgain.isPending}
            className="items-center rounded-lg bg-orange-500 py-4"
            testID="buy-again"
          >
            <Text className="text-base font-semibold text-white">
              {buyAgain.isPending ? "Adding..." : "Buy again"}
            </Text>
          </Pressable>
        ) : null}
        {buyAgain.isError ? (
          <Text className="mt-2 text-xs text-red-600">
            {buyAgain.error.message}
          </Text>
        ) : null}
      </View>
    </KeyboardAwareScrollView>
  );
}
