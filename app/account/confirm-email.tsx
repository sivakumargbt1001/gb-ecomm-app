import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { AuthShell } from "../../src/components/auth/auth-shell";
import { SignInRequired } from "../../src/components/account/sign-in-required";
import { confirmContactChange } from "../../src/lib/account-api";
import { useAuthStore } from "../../src/lib/auth-store";

// Reached from the "confirm your new email" message through the Android App
// Link (app.json intentFilters) instead of the browser.
export default function ConfirmEmailScreen() {
  return (
    <SignInRequired>
      <ConfirmEmail />
    </SignInRequired>
  );
}

function ConfirmEmail() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const setUser = useAuthStore((state) => state.setUser);
  const [status, setStatus] = useState<"loading" | "success" | "error">(token ? "loading" : "error");
  const [message, setMessage] = useState<string | null>(
    token ? null : "The confirmation link is missing its token.",
  );
  // The token last checked: a second link opened while this screen is up
  // brings a new token, and must be checked rather than show the old answer.
  const checked = useRef<string | null>(null);

  useEffect(() => {
    if (!token || checked.current === token) return;
    checked.current = token;
    setStatus("loading");
    setMessage(null);
    confirmContactChange({ kind: "email", token })
      .then((user) => {
        setUser(user);
        setStatus("success");
      })
      .catch((error: Error) => {
        setStatus("error");
        setMessage(error.message || "Could not confirm this email");
      });
  }, [token, setUser]);

  if (status === "loading") {
    return (
      <AuthShell>
        <ActivityIndicator />
        <Text className="text-center text-2xl font-bold text-gray-900">Confirming email</Text>
      </AuthShell>
    );
  }

  const ok = status === "success";
  return (
    <AuthShell>
      <Text className="text-center text-2xl font-bold text-gray-900">
        {ok ? "Email confirmed" : "Confirmation failed"}
      </Text>
      <Text className="text-center text-sm text-gray-500">
        {ok ? "Your email address is now on your account." : (message ?? "The link may have expired.")}
      </Text>
      <Pressable
        onPress={() => router.replace("/(tabs)")}
        className="mt-2 items-center rounded-lg bg-orange-500 py-3"
      >
        <Text className="font-semibold text-white">Continue</Text>
      </Pressable>
    </AuthShell>
  );
}
