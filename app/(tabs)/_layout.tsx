import type React from "react";
import { type ColorValue, Image } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { SiteHeader } from "../../src/components/site-header";
import { CatalogMenu } from "../../src/components/storefront/catalog-menu";
import { useAuthStore } from "../../src/lib/auth-store";
import { needsProfileSetup } from "../../src/lib/profile-setup";
import { useCart } from "../../src/lib/use-cart";
import { usePhoneOtpRequired, useSiteTheme } from "../../src/lib/site-theme-context";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

// The store's own mark stands in for a generic cart glyph, as on the website.
const CART_MARK = require("../../assets/pimkart-cart-mark.png");

function CartTabIcon({ size, focused }: { size: number; focused: boolean }) {
  return (
    <Image
      source={CART_MARK}
      resizeMode="contain"
      style={{ width: size, height: size, opacity: focused ? 1 : 0.6 }}
    />
  );
}

function tabIcon(focusedName: IconName, name: IconName) {
  return function TabIcon({
    color,
    size,
    focused,
  }: {
    color: ColorValue;
    size: number;
    focused: boolean;
  }) {
    return <Ionicons name={focused ? focusedName : name} color={color} size={size} />;
  };
}

export default function TabsLayout() {
  const { count } = useCart();
  const theme = useSiteTheme();
  const user = useAuthStore((state) => state.user);
  const phoneOtpRequired = usePhoneOtpRequired();

  // A session restored on launch must not skip the details step either.
  if (user && needsProfileSetup(user, phoneOtpRequired)) return <Redirect href="/(auth)/complete-profile" />;

  return (
    <>
      {/* Mounted once, above every tab, so the menu opens from any of them. */}
      <CatalogMenu />
      <Tabs
        screenOptions={{
          header: () => <SiteHeader />,
          tabBarActiveTintColor: theme.colors.accent,
        }}
      >
        {/* Tab ids for Maestro: "Home" as text also matches Android's own
            navigation-bar Home button. */}
        <Tabs.Screen
          name="index"
          options={{ title: "Home", tabBarButtonTestID: "tab-home", tabBarIcon: tabIcon("home", "home-outline") }}
        />
        <Tabs.Screen name="wishlist" options={{ title: "Wishlist", tabBarButtonTestID: "tab-wishlist", tabBarIcon: tabIcon("heart", "heart-outline") }} />
        <Tabs.Screen
          name="cart"
          options={{
            title: "Cart",
            tabBarButtonTestID: "tab-cart",
            tabBarIcon: CartTabIcon,
            tabBarBadge: count > 0 ? count : undefined,
          }}
        />
        <Tabs.Screen name="orders" options={{ title: "Orders", tabBarButtonTestID: "tab-orders", tabBarIcon: tabIcon("receipt", "receipt-outline") }} />
        <Tabs.Screen name="account" options={{ title: "Account", tabBarButtonTestID: "tab-account", tabBarIcon: tabIcon("person", "person-outline") }} />
      </Tabs>
    </>
  );
}
