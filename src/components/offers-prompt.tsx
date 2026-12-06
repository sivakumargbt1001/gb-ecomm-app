import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useOffersPreference } from "../lib/use-offers-preference";

// Asked once, after the shopper's first paid order: whether they want offer
// and sale notifications. Off until they say yes; order updates arrive either
// way. Either answer is recorded, so it is never asked again.
export function OffersPrompt() {
  const { preference, update } = useOffersPreference();

  if (!preference?.shouldPrompt && !update.isSuccess) return null;

  if (update.isSuccess) {
    return (
      <View className="w-full flex-row items-center gap-3 rounded-2xl bg-neutral-50 p-4" testID="offers-prompt-done">
        <Ionicons name={update.data.offersPush ? "notifications" : "notifications-off-outline"} size={20} color="#111111" />
        <Text className="flex-1 text-sm text-neutral-700">
          {update.data.offersPush
            ? "You'll hear about offers and sales. Change this any time in Account → Notifications."
            : "No offers. You'll still get updates about your orders."}
        </Text>
      </View>
    );
  }

  return (
    <View className="w-full gap-3 rounded-2xl border border-neutral-200 p-4" testID="offers-prompt">
      <View className="flex-row items-center gap-2">
        <Ionicons name="pricetags-outline" size={20} color="#111111" />
        <Text className="text-base font-semibold text-neutral-900">Get offers and sale alerts?</Text>
      </View>
      <Text className="text-sm text-neutral-500">
        We&apos;ll notify you about discounts and sales. Order updates come either way, and you
        can turn this off any time.
      </Text>
      {update.isError ? <Text className="text-xs text-red-600">{update.error.message}</Text> : null}
      <View className="flex-row gap-3">
        <Pressable
          onPress={() => update.mutate(false)}
          disabled={update.isPending}
          className="flex-1 items-center rounded-xl border border-neutral-300 py-3 active:bg-neutral-100"
          testID="offers-prompt-no"
        >
          <Text className="font-semibold text-neutral-900">Not now</Text>
        </Pressable>
        <Pressable
          onPress={() => update.mutate(true)}
          disabled={update.isPending}
          className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 active:opacity-80"
          testID="offers-prompt-yes"
        >
          {update.isPending ? <ActivityIndicator color="#FFFFFF" /> : null}
          <Text className="font-semibold text-white">Yes, notify me</Text>
        </Pressable>
      </View>
    </View>
  );
}
