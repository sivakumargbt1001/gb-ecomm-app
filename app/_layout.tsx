import "../global.css";

import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { LaunchSplash } from "../src/components/launch-splash";
import { RatePrompt } from "../src/components/rate-prompt";
import { apiFetch, refreshSession, setAuthToken } from "../src/lib/api-client";
import { installAppFont, useAppFonts } from "../src/lib/app-font";
import { useAuthStore } from "../src/lib/auth-store";
import { SiteThemeProvider } from "../src/lib/site-theme-context";
import { loadTokens } from "../src/lib/token-storage";
import { usePushRegistration } from "../src/lib/use-push-registration";

installAppFont();

function PushRegistrar() {
  usePushRegistration();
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
          {/* Screens wait for the typeface so nothing is drawn in the
              fallback font and then re-laid out; the launch splash covers
              the wait. */}
          {fontsReady && <Stack screenOptions={{ headerShown: false }} />}
          {/* "Enjoying Pimkart?" Google Play rating ask (Android only). */}
          {fontsReady && <RatePrompt />}
          <StatusBar style="auto" />
          <LaunchSplash />
        </SiteThemeProvider>
      </QueryClientProvider>
    </KeyboardProvider>
  );
}
