import "../global.css";

import { useEffect, useState } from "react";
import { Stack, useRootNavigationState, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppState, Platform } from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { AppUpdatePrompt } from "../src/components/app-update-prompt";
import { LaunchSplash } from "../src/components/launch-splash";
import { NotificationAsk } from "../src/components/notification-ask";
import { RatePrompt } from "../src/components/rate-prompt";
import { apiFetch, refreshSession, setAuthToken } from "../src/lib/api-client";
import { installAppFont, useAppFonts } from "../src/lib/app-font";
import { useAuthStore } from "../src/lib/auth-store";
import { needsProfileSetup } from "../src/lib/profile-setup";
import { usePreferences } from "../src/lib/use-preferences";
import { SiteThemeProvider, usePhoneOtpRequired } from "../src/lib/site-theme-context";
import { loadTokens } from "../src/lib/token-storage";
import { usePushRegistration } from "../src/lib/use-push-registration";

// React Query only refetches stale data "on focus" when told what focus is.
// On a phone that is the app coming back to the foreground: without this, a
// banner the admin deleted stays on the home screen until the app is killed.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    focusManager.setFocused(state === "active");
  });
}

installAppFont();

function PushRegistrar() {
  usePushRegistration();
  return null;
}

// A signed-in shopper who still owes their details (a phone-only account with no
// email, or an email account with no verified phone) cannot use any screen
// until they have given them. The tabs guard covers the storefront; this one
// covers everything else, deep links to a product or an order included.
function ProfileSetupGate() {
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const segments = useSegments();
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const phoneOtpRequired = usePhoneOtpRequired();

  const path: string[] = segments;
  const first = path[0];
  const second = path[1];
  // The auth screens include the setup screen itself, and the links in the
  // emails that complete it must work.
  const exempt = first === "(auth)" || (first === "account" && second === "confirm-email");

  useEffect(() => {
    if (!navigationReady || !user || !needsProfileSetup(user, phoneOtpRequired) || exempt) return;
    router.replace("/(auth)/complete-profile");
  }, [navigationReady, user, exempt, router, phoneOtpRequired]);

  return null;
}

// Asked once, after a shopper's first sign-in and once their details are in:
// which categories they like. The answer (or a skip) is saved server-side, so
// it follows them across devices and is never asked twice.
function InterestsGate() {
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const segments = useSegments();
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const preferences = usePreferences();
  const phoneOtpRequired = usePhoneOtpRequired();

  const path: string[] = segments;
  const first = path[0];
  const exempt = first === "(auth)" || first === "onboarding";
  const owes = Boolean(user) && !needsProfileSetup(user!, phoneOtpRequired) && preferences.data?.onboarded === false;

  useEffect(() => {
    if (!navigationReady || !owes || exempt) return;
    router.replace("/onboarding");
  }, [navigationReady, owes, exempt, router]);

  return null;
}

function AuthInitializer() {
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    let active = true;

    async function initAuth() {
      const tokens = await loadTokens();
      if (!tokens) {
        if (active) setUser(null);
        return;
      }

      setAuthToken(tokens.accessToken);
      const loadUser = () =>
        apiFetch<{ user: Parameters<typeof setUser>[0] }>("/api/auth/me");
      try {
        let data: Awaited<ReturnType<typeof loadUser>>;
        try {
          data = await loadUser();
        } catch {
          // The stored access token is 15 minutes old at most on a relaunch;
          // the refresh token is what actually keeps a shopper signed in.
          if (!(await refreshSession())) throw new Error("Session expired");
          data = await loadUser();
        }
        if (active) setUser(data.user);
      } catch {
        setAuthToken(null);
        if (active) setUser(null);
      }
    }

    void initAuth();
    return () => {
      active = false;
    };
  }, [setUser]);

  return null;
}

export default function RootLayout() {
  const fontsReady = useAppFonts();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    // Drives KeyboardAwareScrollView: on edge-to-edge Android the window no
    // longer resizes for the keyboard, so screens track it themselves.
    <KeyboardProvider>
      <QueryClientProvider client={queryClient}>
        <SiteThemeProvider>
          <AuthInitializer />
          <PushRegistrar />
          <ProfileSetupGate />
          <InterestsGate />
          {/* Screens wait for the typeface so nothing is drawn in the
              fallback font and then re-laid out; the launch splash covers
              the wait. */}
          {fontsReady && <Stack screenOptions={{ headerShown: false }} />}
          {/* "Enjoying Pimkart?" Google Play rating ask (Android only). */}
          {fontsReady && <RatePrompt />}
          {fontsReady && <AppUpdatePrompt />}
          {fontsReady && <NotificationAsk />}
          <StatusBar style="auto" />
          <LaunchSplash />
        </SiteThemeProvider>
      </QueryClientProvider>
    </KeyboardProvider>
  );
}
