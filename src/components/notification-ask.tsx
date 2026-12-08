import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Modal, Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { usePathname } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuthStore } from "../lib/auth-store";
import { ensureAndroidChannel, expoPushTokenDeps } from "../lib/expo-push-deps";
import { setMarketingPreference } from "../lib/marketing-api";
import { isNotificationAskDue, rememberOffersConsent, snoozeNotificationAsk } from "../lib/push-consent";
import { registerDeviceForPush, registerGuestDeviceForPush, withoutAsking } from "../lib/push-registration";
import { isQuietPath } from "../lib/rate-prompt";
import { useSiteTheme } from "../lib/site-theme-context";
import { useUpdatePromptStore } from "./app-update-prompt";

// After the launch splash and any update prompt have had their turn.
const SHOW_DELAY_MS = 3000;

/**
 * "Don't miss a sale": the app's own card before Android's notification
 * prompt, for everyone, signed in or not. Android only lets an app show its
 * prompt a couple of times, so it is spent only once the shopper has said yes
 * here. A yes is also their consent to offer pushes. Timing rules live in
 * lib/push-consent.ts.
 */
export function NotificationAsk() {
  const theme = useSiteTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const signedIn = useAuthStore((state) => state.status === "authenticated");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shown = useRef(false);
  const quiet = isQuietPath(pathname);

  const check = useCallback(() => {
    if (Platform.OS !== "android" || shown.current || quiet) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      expoPushTokenDeps()
        .getPermissions()
        .then((permission) => isNotificationAskDue(SecureStore, permission, Date.now()))
        .then((due) => {
          // An update prompt on screen goes first; ask on a later visit.
          if (!due || shown.current || useUpdatePromptStore.getState().open) return;
          shown.current = true;
          setOpen(true);
        })
        .catch(() => {});
    }, SHOW_DELAY_MS);
  }, [quiet]);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [check]);

  const notNow = () => {
    setOpen(false);
    void snoozeNotificationAsk(SecureStore, Date.now()).catch(() => {});
  };

  const allow = async () => {
    setBusy(true);
    try {
      // Android files every push under a channel; it must exist before asking.
      await ensureAndroidChannel();
      const deps = expoPushTokenDeps();
      const permission = await deps.requestPermissions();
      await rememberOffersConsent(SecureStore, permission === "granted");
      // Android allows its prompt again after a first refusal; give it days.
      await snoozeNotificationAsk(SecureStore, Date.now());
      if (permission !== "granted") return;
      if (signedIn) {
        await setMarketingPreference(true).catch(() => {});
        void queryClient.invalidateQueries({ queryKey: ["marketing-preference"] });
        await registerDeviceForPush(withoutAsking(deps));
      } else {
        await registerGuestDeviceForPush(withoutAsking(deps));
      }
    } catch {
      // Alerts are an extra: a phone that cannot have them still shops.
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  if (Platform.OS !== "android") return null;
  const primary = theme.colors.primary;

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={notNow}>
      <View className="flex-1 justify-end bg-black/40">
        <Pressable accessibilityLabel="Close" className="absolute inset-0" onPress={notNow} />
        <View testID="notification-ask" className="rounded-t-2xl bg-white px-6 pt-6" style={{ paddingBottom: insets.bottom + 20 }}>
          <View className="h-14 w-14 items-center justify-center self-center rounded-full" style={{ backgroundColor: `${primary}1A` }}>
            <Ionicons name="notifications" size={28} color={primary} />
          </View>
          <Text className="mt-4 text-center text-lg font-bold text-neutral-900">Don&apos;t miss a sale</Text>
          <Text className="mt-1 text-center text-sm leading-5 text-neutral-500">
            Get alerts for new arrivals and offers{signedIn ? ", and updates on your orders" : ""}. You can turn them off any time.
          </Text>
          <View className="mt-5 flex-row items-center gap-2">
            <Pressable testID="notification-ask-later" accessibilityRole="button" onPress={notNow} className="rounded-full px-5 py-3.5 active:opacity-75">
              <Text className="text-base font-semibold" style={{ color: primary }}>
                Not now
              </Text>
            </Pressable>
            <Pressable
              testID="notification-ask-allow"
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void allow()}
              className="flex-1 items-center rounded-full px-5 py-3.5 active:opacity-75"
              style={{ backgroundColor: primary, opacity: busy ? 0.6 : 1 }}
            >
              <Text className="text-base font-semibold text-white">Allow alerts</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
