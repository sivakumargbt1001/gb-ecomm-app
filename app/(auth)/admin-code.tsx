import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { AuthShell } from "../../src/components/auth/auth-shell";
import { resendAdminLoginCode, verifyAdminLoginCode } from "../../src/lib/auth-api";
import { setAuthToken } from "../../src/lib/api-client";
import { useAuthStore } from "../../src/lib/auth-store";
import { settlePendingPhone } from "../../src/lib/pending-phone";
import { saveTokens } from "../../src/lib/token-storage";
import {
  canResend,
  createOtpTimerState,
  formatOtpTime,
  isOtpExpired,
  tickOtpTimerState,
  type OtpTimerState,
} from "../../src/lib/otp-timer";
import { mergeGuestCartAndRefresh } from "../../src/lib/use-cart";

// The backend keeps an admin sign-in code for ten minutes.
const ADMIN_CODE_EXPIRY_SECONDS = 600;
const newTimer = () => createOtpTimerState({ expirySeconds: ADMIN_CODE_EXPIRY_SECONDS });

// The second step of an admin's sign-in: the password was right, and a code
// went to the account's email. Only that code opens a session.
export default function AdminCodeScreen() {
  const { challengeId, email } = useLocalSearchParams<{ challengeId: string; email: string }>();
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);
  const [code, setCode] = useState("");
  const [timer, setTimer] = useState<OtpTimerState>(newTimer);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimer((prev) => tickOtpTimerState(prev));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const verifyMutation = useMutation({
    mutationFn: verifyAdminLoginCode,
    onSuccess: async ({ user: signedIn, tokens }) => {
      await saveTokens(tokens);
      setAuthToken(tokens.accessToken);
      const { user, unproven } = await settlePendingPhone(signedIn);
      setUser(user);
      void mergeGuestCartAndRefresh(queryClient);
      router.replace("/(tabs)");
      if (unproven) router.push("/account/profile");
    },
  });

  const resendMutation = useMutation({
    mutationFn: resendAdminLoginCode,
    onSuccess: () => {
      verifyMutation.reset();
      setTimer(newTimer());
      setCode("");
    },
  });

  const expired = isOtpExpired(timer);
  const resendDisabled = !canResend(timer) || resendMutation.isPending;
  const error = verifyMutation.error ?? resendMutation.error;

  return (
    <AuthShell>
      <View className="gap-1">
        <Text className="text-center text-2xl font-bold text-gray-900">Check your email</Text>
        <Text className="text-center text-sm text-gray-500">
          For staff and seller accounts we also need a sign-in code. We&apos;ve emailed one to
        </Text>
        <Text className="text-center text-sm font-semibold text-gray-900" testID="admin-code-email">
          {email}
        </Text>
      </View>

      {error && (
        <Text className="text-center text-sm font-medium text-red-600">{error.message}</Text>
      )}
      {resendMutation.isSuccess && !error && (
        <Text className="text-center text-sm text-gray-500">A new code is on its way.</Text>
      )}

      <View className="gap-2">
        <Text className="text-sm font-medium text-gray-900">Sign-in code</Text>
        <TextInput
          value={code}
          onChangeText={(value) => setCode(value.replace(/[^0-9]/g, "").slice(0, 6))}
          placeholder="000000"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          className="rounded-lg border border-gray-300 px-4 py-3 text-center text-2xl tracking-widest"
          testID="admin-code-input"
        />
      </View>

      <Pressable
        onPress={() => verifyMutation.mutate({ challengeId, code })}
        disabled={verifyMutation.isPending || code.length !== 6 || expired}
        className="items-center rounded-lg bg-orange-500 py-3 disabled:opacity-50"
        testID="admin-code-submit"
      >
        <Text className="font-semibold text-white">
          {verifyMutation.isPending ? "Verifying..." : "Sign in"}
        </Text>
      </Pressable>

      <View className="items-center gap-3">
        {expired ? (
          <Text className="text-center text-sm font-semibold text-red-600">
            The code has expired. Send a new one.
          </Text>
        ) : (
          <Text className="text-center text-sm text-gray-500">
            Code expires in{" "}
            <Text className="font-semibold text-gray-900">
              {formatOtpTime(timer.expirySeconds)}
            </Text>
          </Text>
        )}

        <Pressable
          onPress={() => resendMutation.mutate({ challengeId })}
          disabled={resendDisabled}
          testID="admin-code-resend"
        >
          <Text
            className={`text-sm font-semibold ${resendDisabled ? "text-gray-400" : "text-black"}`}
          >
            {resendMutation.isPending
              ? "Sending..."
              : canResend(timer)
                ? "Didn't get it? Resend the code"
                : `Didn't get it? Resend in ${timer.cooldownSeconds}s`}
          </Text>
        </Pressable>

        <Pressable onPress={() => router.back()} disabled={verifyMutation.isPending}>
          <Text className="text-sm text-gray-500">Use a different account</Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}
