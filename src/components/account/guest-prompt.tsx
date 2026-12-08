import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";

// What a signed-out shopper sees on the wishlist, orders and account tabs:
// one friendly card instead of three bare text blocks.
export function GuestPrompt({
  icon,
  title,
  message,
  perks = [],
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  perks?: string[];
}) {
  return (
    <View className="flex-1 items-center justify-center bg-white px-8">
      <View className="h-24 w-24 items-center justify-center rounded-full bg-orange-50">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-orange-500">
          <Ionicons name={icon} size={30} color="#FFFFFF" />
        </View>
      </View>
      <Text className="mt-6 text-center text-xl font-extrabold text-[#0b1f5c]">{title}</Text>
      <Text className="mt-2 text-center text-sm leading-5 text-neutral-500">{message}</Text>
      {perks.length > 0 ? (
        <View className="mt-5 gap-2 self-stretch rounded-2xl bg-neutral-50 p-4">
          {perks.map((perk) => (
            <View key={perk} className="flex-row items-center gap-2">
              <Ionicons name="checkmark-circle" size={18} color="#16a34a" />
              <Text className="flex-1 text-sm text-neutral-700">{perk}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Link href="/(auth)/login" asChild>
        <Pressable
          accessibilityRole="button"
          className="mt-7 self-stretch items-center rounded-xl bg-orange-500 py-3.5 active:opacity-80"
        >
          <Text className="text-base font-bold text-white">Log In</Text>
        </Pressable>
      </Link>
      <Link href="/(auth)/signup" asChild>
        <Pressable className="mt-3 py-2">
          <Text className="text-sm font-semibold text-orange-600">New here? Create an account</Text>
        </Pressable>
      </Link>
    </View>
  );
}
