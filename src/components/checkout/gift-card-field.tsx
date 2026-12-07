import { useState } from "react";
import { Pressable, Switch, Text, TextInput, View } from "react-native";
import { formatGiftCardCode } from "@geekbase-labs/shared-types";

import { formatPaise } from "../../lib/catalog-api";
import { issuerLine } from "../../lib/gift-cards";
import { formatOrderDate } from "../../lib/order-status";
import type { GiftCardCheckoutState } from "../../lib/use-gift-cards";

// The cards, the amount each takes and the remainder live in the review step's
// own hook: the pay button and the order summary need the same figures, so this
// is only the control.
export function GiftCardField({ state }: { state: GiftCardCheckoutState }) {
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  // A guest cannot have cards linked to them, and the server refuses a guest
  // who names one, so the control is not offered at all.
  if (!state.signedIn) return null;

  const paidBy = new Map(state.preview?.cards.map((c) => [c.giftCardId, c.amountInPaise]));

  function submit() {
    const error = state.addCode(draft);
    setDraftError(error);
    if (!error) setDraft("");
  }

  const message = draftError ?? state.error;

  return (
    <View testID="gift-card-field" className="gap-2 rounded-lg border border-neutral-200 p-4">
      <Text className="text-sm font-medium text-neutral-800">Gift cards</Text>

      {state.cards.map((card) => (
        <View
          key={card.id}
          testID="gift-card-linked"
          className="flex-row items-center justify-between gap-3"
        >
          <View className="flex-1">
            <Text className="text-sm text-neutral-900">Gift card ending {card.codeLast4}</Text>
            {issuerLine(card.issuerName) ? (
              <Text className="text-xs text-neutral-500">{issuerLine(card.issuerName)}</Text>
            ) : null}
            <Text className="text-xs text-neutral-500">
              {formatPaise(card.balanceInPaise)} left · expires {formatOrderDate(card.expiresAt)}
            </Text>
          </View>
          {paidBy.has(card.id) ? (
            <Text testID={`gift-card-amount-${card.id}`} className="text-sm text-neutral-900">
              −{formatPaise(paidBy.get(card.id) ?? 0)}
            </Text>
          ) : null}
          <Switch
            testID={`gift-card-toggle-${card.id}`}
            accessibilityLabel={`Use gift card ending ${card.codeLast4}`}
            value={state.checkedIds.includes(card.id)}
            onValueChange={() => state.toggle(card.id)}
          />
        </View>
      ))}

      {state.codes.map((code) => (
        <View key={code} testID="gift-card-typed" className="flex-row items-center justify-between">
          <Text className="font-mono text-xs text-neutral-700">{formatGiftCardCode(code)}</Text>
          <Pressable testID="gift-card-typed-remove" onPress={() => state.removeCode(code)} hitSlop={6}>
            <Text className="text-xs font-semibold text-neutral-800 underline">Remove</Text>
          </Pressable>
        </View>
      ))}

      <View className="flex-row gap-2">
        <TextInput
          testID="gift-card-code-input"
          accessibilityLabel="Gift card code"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={submit}
          placeholder="Add a code"
          autoCapitalize="characters"
          autoCorrect={false}
          className="flex-1 rounded-lg border border-neutral-300 px-4 py-3"
        />
        <Pressable
          testID="gift-card-add"
          onPress={submit}
          className="items-center justify-center rounded-lg border border-neutral-300 px-5"
        >
          <Text className="text-sm font-semibold text-neutral-800">Add</Text>
        </Pressable>
      </View>

      {message ? (
        <Text testID="gift-card-error" className="text-xs text-red-600">
          {message}
        </Text>
      ) : null}

      {state.pricing ? (
        <Text className="text-xs text-neutral-500">Pricing your gift cards…</Text>
      ) : null}
    </View>
  );
}
