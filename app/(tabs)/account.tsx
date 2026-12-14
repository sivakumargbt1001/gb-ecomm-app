import { GuestPrompt } from "../../src/components/account/guest-prompt";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Link, type Href } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";

import { useAuthStore } from "../../src/lib/auth-store";
import { logout as logoutRequest } from "../../src/lib/auth-api";
import { setAuthToken } from "../../src/lib/api-client";
import { clearTokens, loadTokens } from "../../src/lib/token-storage";
import { detachPushDevice } from "../../src/lib/push-registration";
import { ReferralCard } from "../../src/components/account/referral-card";
import { RewardsCard } from "../../src/components/account/rewards-card";
import { formatPhone } from "@geekbase-labs/shared-types";
import { canUseSourcingFor } from "../../src/lib/sourcing";
import { fetchSiteSettings } from "../../src/lib/site-settings-api";
import { useOwnerMe } from "../../src/lib/owner-api";
import { SITE_SETTINGS_QUERY_KEY } from "../../src/lib/site-theme-context";

// Account deletion is handled by support; Google Play wants the path reachable
// from inside the app, so this opens the website page that explains it.
const WEBSITE_URL = process.env.EXPO_PUBLIC_WEBSITE_URL ?? "https://pimkart.com";

type IconName = keyof typeof Ionicons.glyphMap;

const SECTIONS: { label: string; hint: string; href: Href; testID: string; icon: IconName }[] = [
  {
    label: "Profile",
    hint: "Your details, dates and fit",
    href: "/account/profile",
    testID: "account-profile",
    icon: "person-outline",
  },
  {
    label: "Addresses",
    hint: "Where your orders are delivered",
    href: "/account/addresses",
    testID: "account-addresses",
    icon: "location-outline",
  },
  {
    label: "Security",
    hint: "Password and sign-in",
    href: "/account/security",
    testID: "account-security",
    icon: "shield-checkmark-outline",
  },
  {
    label: "Gift cards",
    hint: "Your balance and how you have used it",
    href: "/account/gift-cards",
    testID: "account-gift-cards",
    icon: "gift-outline",
  },
  {
    label: "Notifications",
    hint: "Offers and sales, order updates",
    href: "/account/notifications",
    testID: "account-notifications",
    icon: "notifications-outline",
  },
  {
    label: "Your interests",
    hint: "What you like, so we show it first",
    href: "/onboarding",
    testID: "account-interests",
    icon: "sparkles-outline",
  },
  {
    label: "Track your order",
    hint: "Order history and delivery status",
    href: "/(tabs)/orders",
    testID: "track-order-link",
    icon: "cube-outline",
  },
  {
    label: "Wishlist",
    hint: "Products you have saved",
    href: "/(tabs)/wishlist",
    testID: "account-wishlist",
    icon: "heart-outline",
  },
  {
    label: "My reviews",
    hint: "What you have rated and written",
    href: "/account/reviews",
    testID: "account-reviews",
    icon: "star-outline",
  },
];

// Only for source admins and super admins; everyone else never sees the row.
const SOURCING_SECTION: (typeof SECTIONS)[number] = {
  label: "Sourcing",
  hint: "Suppliers, prices and photos",
  href: "/account/sourcing",
  testID: "account-sourcing",
  icon: "storefront-outline",
};

// Only for product owners (matched by verified email on the server).
const OWNER_SECTION: (typeof SECTIONS)[number] = {
  label: "Owner dashboard",
  hint: "Your products, sales and orders to ship",
  href: "/account/owner",
  testID: "account-owner",
  icon: "stats-chart-outline",
};

export default function AccountScreen() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const ownerMe = useOwnerMe();

  // "Sell on PimKart" shows only once the owner has opened seller sign-ups.
  const { data: settings } = useQuery({
    queryKey: SITE_SETTINGS_QUERY_KEY,
    queryFn: fetchSiteSettings,
    staleTime: 5 * 60 * 1000,
  });
  const logoutMutation = useMutation({
    mutationFn: async () => {
      // Drop the device first: this call rides the auth token onSettled is
      // about to clear, and a phone that changes hands must stop receiving the
      // last shopper's order pushes.
      await detachPushDevice();
      const tokens = await loadTokens();
      if (tokens) {
        await logoutRequest({ refreshToken: tokens.refreshToken });
      }
    },
    onSettled: async () => {
      await clearTokens();
      setAuthToken(null);
      logout();
    },
  });

  if (!user) {
    return (
      <GuestPrompt
        icon="person-outline"
        title="Welcome to PimKart"
        message="Log in to manage your orders, addresses and rewards."
        perks={["Earn points on every order", "Faster checkout with saved addresses"]}
      />
    );
  }

  const greeting = user.name ? `Hi, ${user.name}` : (user.email ?? formatPhone(user.phone) ?? "");

  return (
    <ScrollView className="flex-1 bg-white" contentContainerStyle={{ padding: 20, gap: 16 }}>
      <View className="flex-row items-center gap-4 rounded-3xl bg-[#0b1f5c] p-5">
        <View className="h-14 w-14 items-center justify-center rounded-full bg-orange-500">
          <Text className="text-xl font-extrabold text-white">
            {(user.name ?? user.email ?? "?").trim().charAt(0).toUpperCase()}
          </Text>
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-xl font-bold text-white" testID="account-greeting" numberOfLines={1}>
            {greeting}
          </Text>
          {user.name ? (
            <Text className="text-sm text-orange-200" numberOfLines={1}>
              {user.email ?? formatPhone(user.phone)}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Rewards lead the tab, highlighted on the brand colour. */}
      <RewardsCard />

      <View className="overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm">
        {[
          ...(ownerMe.data?.owner ? [OWNER_SECTION] : []),
          ...(canUseSourcingFor(user) ? [SOURCING_SECTION] : []),
          ...SECTIONS,
        ].map((section, index) => (
          <Link key={section.testID} href={section.href} asChild>
            <Pressable
              testID={section.testID}
              className={`flex-row items-center gap-3 px-4 py-3.5 active:bg-neutral-50 ${
                index > 0 ? "border-t border-neutral-100" : ""
              }`}
            >
              <View className="h-10 w-10 items-center justify-center rounded-full bg-orange-50">
                <Ionicons name={section.icon} size={20} color="#e05a05" />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="text-base font-semibold text-neutral-900">{section.label}</Text>
                <Text className="text-xs text-neutral-500">{section.hint}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#a3a3a3" />
            </Pressable>
          </Link>
        ))}
      </View>

      <ReferralCard />

      {user.role === "customer" && settings?.sellerSignupEnabled ? (
        // Asking to sell happens on the website, where the seller portal lives;
        // the same account becomes the seller account once it is approved.
        <Pressable
          accessibilityRole="link"
          testID="account-sell"
          onPress={() => Linking.openURL(`${WEBSITE_URL}/sell`)}
          className="flex-row items-center gap-3 rounded-2xl border border-neutral-100 bg-white px-4 py-3.5 shadow-sm active:bg-neutral-50"
        >
          <View className="h-10 w-10 items-center justify-center rounded-full bg-orange-50">
            <Ionicons name="storefront-outline" size={20} color="#e05a05" />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-base font-semibold text-neutral-900">Sell on PimKart</Text>
            <Text className="text-xs text-neutral-500">Ask to open your own store. We check every request.</Text>
          </View>
          <Ionicons name="open-outline" size={18} color="#a3a3a3" />
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => logoutMutation.mutate()}
        disabled={logoutMutation.isPending}
        className="flex-row items-center justify-center gap-2 rounded-xl border border-neutral-200 py-3.5 disabled:opacity-50"
      >
        <Ionicons name="log-out-outline" size={18} color="#0b1f5c" />
        <Text className="font-semibold text-[#0b1f5c]">
          {logoutMutation.isPending ? "Logging out..." : "Log Out"}
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="link"
        testID="account-delete"
        onPress={() => Linking.openURL(`${WEBSITE_URL}/delete-account`)}
        className="items-center py-2"
      >
        <Text className="text-sm text-neutral-500 underline">Delete my account</Text>
      </Pressable>
    </ScrollView>
  );
}
