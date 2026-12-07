import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import type { GiftCard } from "@geekbase-labs/shared-types";

import { SignInRequired } from "../../src/components/account/sign-in-required";
import { formatPaise } from "../../src/lib/catalog-api";
import {
  giftCardStatusLabel,
  giftCardTransactionLabel,
  issuerLine,
  signedRupees,
} from "../../src/lib/gift-cards";
import { formatOrderDate } from "../../src/lib/order-status";
import { useGiftCardTransactions, useMyGiftCards } from "../../src/lib/use-gift-cards";

export default function GiftCardsScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "Gift cards" }} />
      <GiftCards />
    </SignInRequired>
  );
}

// A card shows its balance and, opened, the history that explains it. Cards are
// linked to the shopper's verified phone number on the server, so there is
// nothing to add here.
function GiftCards() {
  const { cards, isLoading, error } = useMyGiftCards();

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
        <Text className="text-sm text-red-600">{error.message}</Text>
      </View>
    );
  }
  if (cards.length === 0) {
    return (
      <View testID="gift-cards-empty" className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-lg font-semibold text-neutral-900">No gift cards yet</Text>
        <Text className="mt-1 text-center text-sm text-neutral-500">
          A gift card sent to your verified mobile number shows up here. At checkout, pick it to pay
          for part or all of an order.
        </Text>
        <Pressable
          onPress={() => router.navigate("/(tabs)")}
          className="mt-6 rounded-lg bg-orange-500 px-8 py-3"
        >
          <Text className="font-semibold text-white">Continue browsing</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-neutral-50" contentContainerStyle={{ padding: 16, gap: 12 }}>
      {cards.map((card) => (
        <CardRow key={card.id} card={card} />
      ))}
    </ScrollView>
  );
}

function CardRow({ card }: { card: GiftCard }) {
  const [open, setOpen] = useState(false);
  const history = useGiftCardTransactions(card.id, open);
  const usable = card.status === "active";
  const issuer = issuerLine(card.issuerName);

  return (
    <View testID="gift-card-row" className="rounded-2xl bg-white p-4 shadow-sm">
      <Pressable
        testID="gift-card-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        className="gap-1"
      >
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-semibold text-neutral-900">
            Gift card ending {card.codeLast4}
          </Text>
          <Text
            testID="gift-card-status"
            className={usable ? "text-xs font-semibold text-green-700" : "text-xs text-neutral-500"}
          >
            {giftCardStatusLabel(card.status)}
          </Text>
        </View>
        {issuer ? (
          <Text testID="gift-card-issuer" className="text-xs text-neutral-500">
            {issuer}
          </Text>
        ) : null}
        <Text testID="gift-card-balance" className="text-2xl font-extrabold text-neutral-900">
          {formatPaise(card.balanceInPaise)}
        </Text>
        <Text className="text-xs text-neutral-500">
          of {formatPaise(card.initialInPaise)} · {usable ? "expires" : "valid until"}{" "}
          {formatOrderDate(card.expiresAt)}
        </Text>
      </Pressable>

      {open ? (
        <View testID="gift-card-history" className="mt-3 border-t border-neutral-100 pt-2">
          {history.isLoading ? (
            <ActivityIndicator />
          ) : history.isError ? (
            <Text className="text-xs text-red-600">{history.error.message}</Text>
          ) : (
            (history.data ?? []).map((row) => (
              <View key={row.id} className="flex-row items-start justify-between gap-3 py-1.5">
                <View className="flex-1">
                  <Text className="text-sm text-neutral-800">{giftCardTransactionLabel(row.kind)}</Text>
                  <Text className="text-xs text-neutral-500">{formatOrderDate(row.createdAt)}</Text>
                </View>
                <Text className="text-sm font-medium text-neutral-900">
                  {signedRupees(row.amountInPaise)}
                </Text>
              </View>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}
