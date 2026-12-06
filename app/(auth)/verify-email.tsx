import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { AuthShell } from "../../src/components/auth/auth-shell";
import { verifyEmail } from "../../src/lib/auth-api";

// Reached from the verification email: the https link opens here through the
// Android App Link (app.json intentFilters) instead of the browser.
export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error",
  );
  const [message, setMessage] = useState<string | null>(
    token ? null : "Verification token is missing from the link.",
  );
  // The token last checked: a second link opened while this screen is up
  // brings a new token, and must be checked rather than show the old answer.
  const checked = useRef<string | null>(null);

  useEffect(() => {
    if (!token || checked.current === token) return;
    checked.current = token;
    setStatus("loading");
    setMessage(null);
    verifyEmail(token)
      .then(() => setStatus("success"))
      .catch((error: Error) => {
        setStatus("error");
        setMessage(error.message || "Failed to verify email");
      });
  }, [token]);

  if (status === "loading") {
    return (
      <AuthShell>
        <ActivityIndicator />
        <Text className="text-center text-2xl font-bold text-gray-900">Verifying Email</Text>
        <Text className="text-center text-sm text-gray-500">
          Please wait while we verify your email address...
        </Text>
      </AuthShell>
    );
  }

  const ok = status === "success";
  return (
    <AuthShell>
      <Text className="text-center text-2xl font-bold text-gray-900">
        {ok ? "Email Verified!" : "Verification Failed"}
      </Text>
      <Text className="text-center text-sm text-gray-500">
        {ok
          ? "Thank you. Your email address has been verified. You can now log in."
          : (message ?? "The link may have expired or is invalid.")}
      </Text>
      <Pressable
        onPress={() => router.replace("/(auth)/login")}
        className="mt-2 items-center rounded-lg bg-orange-500 py-3"
      >
        <Text className="font-semibold text-white">{ok ? "Go to Login" : "Return to Login"}</Text>
      </Pressable>
    </AuthShell>
  );
}
