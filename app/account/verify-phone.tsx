import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Stack, router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { formatPhone, type OtpChannel } from "@geekbase-labs/shared-types";

import {
  SignInRequired,
  inputClass,
  secondaryButtonClass,
} from "../../src/components/account/sign-in-required";
import { SubmitButton } from "../../src/components/auth/submit-button";
import { confirmContactChange, requestContactChange } from "../../src/lib/account-api";
import { useAuthStore } from "../../src/lib/auth-store";
import { canResend, createOtpTimerState, tickOtpTimerState } from "../../src/lib/otp-timer";
import { useSmsOtpEnabled } from "../../src/lib/site-theme-context";
import { KeyboardAwareScrollView } from "../../src/components/ui/keyboard-aware-scroll-view";

export default function VerifyPhoneScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "Verify mobile number" }} />
      <VerifyPhone />
    </SignInRequired>
  );
}

// Proves the number already saved on the account with a code sent to it.
function VerifyPhone() {
  const user = useAuthStore((state) => state.user)!;
  const setUser = useAuthStore((state) => state.setUser);
  const smsOtpEnabled = useSmsOtpEnabled();
  const phone = user.phone ?? "";
  const [sentBy, setSentBy] = useState<OtpChannel | null>(null);
  const [code, setCode] = useState("");
  const [timer, setTimer] = useState(() => createOtpTimerState());

  useEffect(() => {
    const interval = setInterval(() => setTimer((prev) => tickOtpTimerState(prev)), 1000);
    return () => clearInterval(interval);
  }, []);

  const verify = useMutation({
    mutationFn: () => confirmContactChange({ kind: "phone", phone, code }),
    onSuccess: (updated) => {
      setUser(updated);
      router.back();
    },
  });

  const send = useMutation({
    mutationFn: (channel: OtpChannel) => requestContactChange({ kind: "phone", phone, channel }),
    onSuccess: (_, channel) => {
      setSentBy(channel);
      setCode("");
      setTimer(createOtpTimerState());
      verify.reset();
    },
  });

  const error = verify.error ?? send.error;
  const waiting = !canResend(timer);

  if (!user.phone) {
    return (
      <View className="flex-1 bg-white p-5">
        <Text className="text-sm text-neutral-500">Add a mobile number to your profile first.</Text>
      </View>
    );
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-white" contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Text className="text-sm text-neutral-600" testID="verify-phone-destination">
        {sentBy
          ? `Enter the 6-digit code we sent on ${sentBy === "whatsapp" ? "WhatsApp" : "SMS"} to `
          : "We'll send a 6-digit code on WhatsApp to "}
        <Text className="font-semibold text-neutral-900">{formatPhone(phone)}</Text>.
      </Text>

      {sentBy ? (
        <TextInput
          value={code}
          onChangeText={(value) => setCode(value.replace(/[^0-9]/g, "").slice(0, 6))}
          placeholder="000000"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          accessibilityLabel="Verification code"
          className={`${inputClass} text-center text-2xl tracking-widest`}
          testID="verify-phone-code"
        />
      ) : null}

      {error ? <Text className="text-sm text-red-600">{error.message}</Text> : null}

      {sentBy ? (
        <>
          <SubmitButton
            onPress={() => verify.mutate()}
            disabled={code.length !== 6}
            label="Verify"
            pending={verify.isPending}
            pendingLabel="Verifying…"
            testID="verify-phone-submit"
          />
          <Pressable
            onPress={() => send.mutate(sentBy)}
            disabled={send.isPending || waiting}
            className={secondaryButtonClass}
            testID="verify-phone-resend"
          >
            <Text className="font-semibold text-neutral-900">
              {send.isPending ? "Sending…" : waiting ? `Resend code in ${timer.cooldownSeconds}s` : "Resend code"}
            </Text>
          </Pressable>
          {sentBy === "whatsapp" && smsOtpEnabled ? (
            <Pressable
              onPress={() => send.mutate("sms")}
              disabled={send.isPending}
              className={secondaryButtonClass}
              testID="verify-phone-sms"
            >
              <Text className="font-semibold text-neutral-900">Send code by SMS</Text>
            </Pressable>
          ) : null}
        </>
      ) : (
        <SubmitButton
          onPress={() => send.mutate("whatsapp")}
          motion="send"
          label="Send code"
          pending={send.isPending}
          pendingLabel="Sending…"
          testID="verify-phone-send"
        />
      )}
    </KeyboardAwareScrollView>
  );
}
