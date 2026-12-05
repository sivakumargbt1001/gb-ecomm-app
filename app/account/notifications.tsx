import { ActivityIndicator, Linking, Pressable, Switch, Text, View } from "react-native";
import { Stack } from "expo-router";

import { SignInRequired } from "../../src/components/account/sign-in-required";
import { useOffersPreference } from "../../src/lib/use-offers-preference";

export default function NotificationsScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "Notifications" }} />
      <NotificationSettings />
    </SignInRequired>
  );
}

function NotificationSettings() {
  const { preference, isLoading, update, hasDevice } = useOffersPreference();
  const on = update.isPending ? update.variables : (preference?.offersPush ?? false);

  return (
    <View className="flex-1 gap-4 bg-white p-5">
      <View className="rounded-xl border border-neutral-200 p-4">
        <View className="flex-row items-center justify-between gap-4">
          <View className="flex-1 gap-1">
            <Text className="text-base font-semibold text-neutral-900">Offers &amp; sales</Text>
            <Text className="text-sm text-neutral-500">
              Discounts, sales and new arrivals. Off unless you turn it on.
            </Text>
          </View>
          {isLoading ? (
            <ActivityIndicator />
          ) : (
            <Switch
              value={Boolean(on)}
              onValueChange={(value) => update.mutate(value)}
              disabled={update.isPending}
              testID="offers-switch"
            />
          )}
        </View>
        {update.isError ? (
          <Text className="mt-2 text-sm text-red-600">{update.error.message}</Text>
        ) : null}
        {preference?.offersPush && !hasDevice ? (
          <Pressable onPress={() => Linking.openSettings()} className="mt-3">
            <Text className="text-sm text-amber-700 underline">
              Notifications are blocked for Pimkart on this phone. Allow them in Settings.
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View className="rounded-xl border border-neutral-200 p-4">
        <Text className="text-base font-semibold text-neutral-900">Order updates</Text>
        <Text className="mt-1 text-sm text-neutral-500">
          Payment, shipping, delivery and refund updates are always sent, whatever you choose
          above.
        </Text>
      </View>
    </View>
  );
}
