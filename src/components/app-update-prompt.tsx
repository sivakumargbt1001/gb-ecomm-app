import { useEffect, useState } from "react";
import { AppState, Image, Linking, Modal, Platform, Pressable, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Application from "expo-application";
import * as SecureStore from "expo-secure-store";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { appUpdateState } from "@geekbase-labs/shared-types";

import { isUpdateOfferSnoozed, parseBuildNumber, playUpdateUrls, snoozeUpdateOffer } from "../lib/app-update";
import { fetchSiteSettings } from "../lib/site-settings-api";
import { SITE_SETTINGS_QUERY_KEY, useSiteTheme } from "../lib/site-theme-context";

const PACKAGE = Application.applicationId ?? "com.pimkart.app";
const APP_ICON = require("../../assets/icon.png");
const INSTALLED_BUILD = parseBuildNumber(Application.nativeBuildVersion);

// Whether the sheet is up, so other launch prompts wait their turn.
export const useUpdatePromptStore = create<{ open: boolean }>(() => ({ open: false }));

async function openPlayPage(): Promise<void> {
  const urls = playUpdateUrls(PACKAGE);
  try {
    await Linking.openURL(urls.app);
  } catch {
    await Linking.openURL(urls.web);
  }
}

/**
 * "A new version of PimKart is available". Checked on launch and every time
 * the app comes back to the front, against the build numbers the admin set on
 * the website. Below the minimum build the sheet cannot be dismissed.
 *
 * Android only: the app ships on Google Play.
 */
export function AppUpdatePrompt() {
  const theme = useSiteTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [snoozed, setSnoozed] = useState(true);

  const { data: settings } = useQuery({ queryKey: SITE_SETTINGS_QUERY_KEY, queryFn: fetchSiteSettings, staleTime: 5 * 60 * 1000 });

  // Back from the background (perhaps hours later, perhaps after a release):
  // ask the server again rather than trusting the cached settings.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void queryClient.invalidateQueries({ queryKey: SITE_SETTINGS_QUERY_KEY });
    });
    return () => sub.remove();
  }, [queryClient]);

  const state = settings ? appUpdateState(INSTALLED_BUILD, settings) : "current";
  const latest = settings?.latestAppBuild ?? null;

  useEffect(() => {
    if (state !== "available" || latest === null) return;
    isUpdateOfferSnoozed(SecureStore, latest, Date.now())
      .then(setSnoozed)
      .catch(() => setSnoozed(false));
  }, [state, latest]);

  const required = state === "required";
  const open = Platform.OS === "android" && (required || (state === "available" && !snoozed));
  useEffect(() => {
    useUpdatePromptStore.setState({ open });
  }, [open]);

  if (Platform.OS !== "android") return null;
  const primary = theme.colors.primary;

  const later = () => {
    setSnoozed(true);
    if (latest !== null) void snoozeUpdateOffer(SecureStore, latest, Date.now()).catch(() => {});
  };

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={required ? () => {} : later}>
      <View className="flex-1 justify-end bg-black/40">
        {required ? null : <Pressable accessibilityLabel="Close" className="absolute inset-0" onPress={later} />}
        <View testID="app-update" className="rounded-t-2xl bg-white px-6 pt-5" style={{ paddingBottom: insets.bottom + 20 }}>
          <View className="flex-row items-center gap-3">
            <Image source={APP_ICON} className="h-[52px] w-[52px] rounded-xl" />
            <View className="flex-1">
              <Text className="text-lg font-bold text-neutral-900">
                {required ? "Please update PimKart" : "A new version is available"}
              </Text>
              <Text className="mt-0.5 text-sm text-neutral-500">
                {required
                  ? "This version no longer works. Update to keep shopping."
                  : "Update for the latest features and fixes."}
              </Text>
            </View>
          </View>
          <View className="mt-5 flex-row items-center gap-2">
            {required ? null : (
              <Pressable testID="app-update-later" accessibilityRole="button" onPress={later} className="rounded-full px-5 py-3.5 active:opacity-75">
                <Text className="text-base font-semibold" style={{ color: primary }}>
                  Later
                </Text>
              </Pressable>
            )}
            <Pressable
              testID="app-update-now"
              accessibilityRole="button"
              onPress={() => void openPlayPage().catch(() => {})}
              className="flex-1 items-center rounded-full px-5 py-3.5 active:opacity-75"
              style={{ backgroundColor: primary }}
            >
              <Text className="text-base font-semibold text-white">Update now</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
