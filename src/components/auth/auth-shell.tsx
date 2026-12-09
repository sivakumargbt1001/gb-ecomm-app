import { Pressable, Text, View } from "react-native";
import { Link, type LinkProps } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useSiteTheme } from "../../lib/site-theme-context";
import { SiteBrand } from "../site-brand";
import { KeyboardAwareScrollView } from "../ui/keyboard-aware-scroll-view";
import { FashionCards } from "./fashion-cards";

const PERKS: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: "car-outline", label: "Track every order" },
  { icon: "bag-check-outline", label: "Easy 7-day returns" },
  { icon: "gift-outline", label: "Rewards on every purchase" },
  { icon: "sparkles-outline", label: "Early access to sales" },
];

export const authInputClass = "rounded-lg border border-gray-300 px-4 py-3.5 text-base text-gray-900";

export function AuthHeading({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-3xl font-bold text-gray-900">{title}</Text>
      <Text className="text-base text-gray-500">{children}</Text>
    </View>
  );
}

export type AuthMethod = "phone" | "email";

const METHODS: { value: AuthMethod; label: string }[] = [
  { value: "phone", label: "Mobile number" },
  { value: "email", label: "Email" },
];

export function AuthMethodTabs({
  method,
  onChange,
}: {
  method: AuthMethod;
  onChange: (method: AuthMethod) => void;
}) {
  return (
    <View className="flex-row rounded-xl bg-gray-100 p-1">
      {METHODS.map(({ value, label }) => (
        <Pressable
          key={value}
          accessibilityRole="tab"
          accessibilityState={{ selected: method === value }}
          onPress={() => onChange(value)}
          className={`flex-1 rounded-lg py-3 ${method === value ? "bg-white" : ""}`}
        >
          <Text
            className={`text-center text-sm font-semibold ${
              method === value ? "text-gray-900" : "text-gray-500"
            }`}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// The way across to the other form: one line, so it never competes with the
// button above it.
export function AuthSwitch({
  question,
  action,
  href,
}: {
  question: string;
  action: string;
  href: LinkProps["href"];
}) {
  return (
    <View className="flex-row flex-wrap items-center justify-center border-t border-gray-200 pt-4">
      <Text className="text-sm text-gray-500">{question}</Text>
      <Link href={href} asChild>
        <Pressable className="px-2 py-3" hitSlop={4}>
          <Text className="text-sm font-semibold text-orange-600">{action}</Text>
        </Pressable>
      </Link>
    </View>
  );
}

// The frame around every account form: the logo, then the form with room to
// breathe. Sign-in and sign-up also show the website's fashion banner above it
// and what an account gives in a short strip underneath.
export function AuthShell({
  children,
  showPerks = false,
}: {
  children: React.ReactNode;
  showPerks?: boolean;
}) {
  const { siteName } = useSiteTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAwareScrollView
      keyboardShouldPersistTaps="handled"
      className="flex-1 bg-white"
      contentContainerStyle={{
        flexGrow: 1,
        paddingHorizontal: 24,
        paddingTop: insets.top + 32,
        paddingBottom: insets.bottom + 24,
        gap: 32,
      }}
    >
      <View className="items-center">
        <SiteBrand />
      </View>

      {showPerks ? (
        <View
          testID="auth-banner"
          className="w-full max-w-md flex-row items-center justify-between gap-3 self-center overflow-hidden rounded-2xl bg-[#0b1f5c] px-4 py-3"
        >
          <View className="flex-1">
            <Text className="text-base font-bold text-white">Wear it. Gift it. Love it.</Text>
            <Text className="mt-1 text-xs text-white/80">Fashion and customised gifts for everyone.</Text>
          </View>
          <FashionCards />
        </View>
      ) : null}

      <View testID="auth-form" className="w-full max-w-md gap-6 self-center">
        {children}
      </View>

      {showPerks ? (
        <View
          testID="auth-perks"
          accessibilityLabel={`Why join ${siteName}`}
          className="w-full max-w-md flex-row flex-wrap gap-y-4 self-center rounded-2xl bg-gray-100 p-4"
        >
          {PERKS.map(({ icon, label }) => (
            <View key={label} className="w-1/2 flex-row items-center gap-2 pr-2">
              <Ionicons name={icon} size={20} color="#f96a0b" />
              <Text className="flex-1 text-xs text-gray-600">{label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </KeyboardAwareScrollView>
  );
}
