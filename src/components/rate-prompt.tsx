import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { usePathname } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useSiteTheme } from "../lib/site-theme-context";
import {
  isQuietPath,
  isRatePromptDue,
  markRatePromptDone,
  playListingUrls,
  RATING_LABELS,
  snoozeRatePrompt,
} from "../lib/rate-prompt";

/**
 * "Enjoying Pimkart?" — the usual app-store rating ask, ported from duduHR.
 * The shopper taps 1–5 stars and Submit, and the Play Store opens on the
 * app's listing so they can post the rating and a review there. Play cannot
 * take a rating from another app, so they tap the stars again in Play; every
 * rating goes to Play (Google's policy forbids steering only happy users to
 * the store).
 *
 * Android only. Timing rules live in lib/rate-prompt.ts.
 */

// Let the app settle (fonts, launch splash) before asking.
const SHOW_DELAY_MS = 2000;
const PACKAGE = Constants.expoConfig?.android?.package ?? "com.geekbaselab.gbecommapp";
const APP_NAME = Constants.expoConfig?.name ?? "Pimkart";
const APP_ICON = require("../../assets/icon.png");
const STAR_EMPTY = "#D4D4D4";

async function openPlayListing(): Promise<void> {
  const urls = playListingUrls(PACKAGE);
  try {
    await Linking.openURL(urls.app);
  } catch {
    await Linking.openURL(urls.web);
  }
}

export function RatePrompt() {
  const theme = useSiteTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shown = useRef(false);
  // The backdrop fades with the Modal; the sheet slides up on its own.
  const [slide] = useState(() => new Animated.Value(0));

  const check = useCallback(() => {
    if (Platform.OS !== "android" || shown.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      isRatePromptDue(SecureStore, Date.now())
        .then((due) => {
          if (!due || shown.current) return;
          shown.current = true;
          setStars(0);
          setError(null);
          setOpen(true);
        })
        .catch(() => {});
    }, SHOW_DELAY_MS);
  }, []);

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
    shown.current = false;
    void snoozeRatePrompt(SecureStore, Date.now()).catch(() => {});
  };

  const submit = async () => {
    if (!stars) return;
    setBusy(true);
    setError(null);
    try {
      await openPlayListing();
      await markRatePromptDone(SecureStore).catch(() => {});
      setOpen(false);
    } catch {
      setError("Couldn't open the Play Store. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const visible = open && !isQuietPath(pathname);

  useEffect(() => {
    if (!visible) return;
    slide.setValue(0);
    Animated.timing(slide, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, slide]);

  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [480, 0] });
  const primary = theme.colors.primary;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={notNow}
    >
      <View className="flex-1 justify-end">
        <Pressable
          testID="rate-backdrop"
          onPress={busy ? undefined : notNow}
          accessibilityLabel="Not now"
          className="absolute inset-0"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
        />
        <Animated.View
          testID="rate-prompt"
          className="rounded-t-2xl bg-white px-6 pt-2"
          style={{ paddingBottom: insets.bottom + 20, transform: [{ translateY }] }}
        >
          <View className="mb-3 h-1 w-10 self-center rounded-full bg-neutral-200" />

          <View className="flex-row items-center justify-center gap-1.5">
            <Ionicons name="logo-google-playstore" size={16} color="#01875F" />
            <Text className="text-sm text-neutral-500">Google Play</Text>
          </View>

          <View className="mt-4 flex-row items-center gap-3">
            <Image source={APP_ICON} className="h-[52px] w-[52px] rounded-xl" />
            <View className="flex-1">
              <Text className="text-base font-semibold text-neutral-900">{APP_NAME}</Text>
              <Text className="mt-0.5 text-sm text-neutral-500">Rate this app</Text>
            </View>
          </View>

          <Text className="mt-4 text-center text-lg font-bold text-neutral-900">
            Enjoying {APP_NAME}?
          </Text>
          <Text className="mt-1 text-center text-sm leading-5 text-neutral-500">
            Tell other shoppers what you think. It takes a few seconds.
          </Text>

          <View
            className="mt-4 flex-row justify-center gap-1"
            accessibilityRole="radiogroup"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                testID={`rate-star-${n}`}
                onPress={() => setStars(n)}
                hitSlop={6}
                accessibilityRole="radio"
                accessibilityState={{ checked: stars === n }}
                accessibilityLabel={`${n} star${n === 1 ? "" : "s"}`}
                className="p-0.5 active:scale-90"
              >
                <Ionicons
                  name={n <= stars ? "star" : "star-outline"}
                  size={40}
                  color={n <= stars ? primary : STAR_EMPTY}
                />
              </Pressable>
            ))}
          </View>
          <Text className="mt-2 min-h-[20px] text-center text-sm font-semibold text-neutral-900">
            {stars ? RATING_LABELS[stars] : " "}
          </Text>
          {stars ? (
            <Text className="text-center text-xs text-neutral-500">
              Next, tap the stars again on Google Play to post your rating.
            </Text>
          ) : null}

          {error ? (
            <Text testID="rate-error" className="mt-3 text-center text-xs text-red-600">
              {error}
            </Text>
          ) : null}

          <View className="mt-5 flex-row items-center gap-2">
            <Pressable
              testID="rate-later"
              onPress={notNow}
              disabled={busy}
              accessibilityRole="button"
              className="rounded-full px-5 py-3.5 active:opacity-75"
            >
              <Text className="text-base font-semibold" style={{ color: primary }}>
                Not now
              </Text>
            </Pressable>
            <Pressable
              testID="rate-submit"
              onPress={submit}
              disabled={!stars || busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: !stars || busy }}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-full px-5 py-3.5 active:opacity-75"
              style={{ backgroundColor: primary, opacity: !stars || busy ? 0.4 : 1 }}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="logo-google-playstore" size={18} color="#FFFFFF" />
                  <Text className="text-base font-semibold text-white" numberOfLines={1}>
                    Rate on Play Store
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
