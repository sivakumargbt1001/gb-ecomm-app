import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { SavePhoneSchema, type OtpChannel, type User } from "@geekbase-labs/shared-types";

import { AuthShell } from "../../src/components/auth/auth-shell";
import { PhoneField } from "../../src/components/ui/phone-field";
import {
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "../../src/components/account/sign-in-required";
import {
  confirmContactChange,
  requestContactChange,
  savePhone,
  updateProfile,
} from "../../src/lib/account-api";
import { apiFetch } from "../../src/lib/api-client";
import { useAuthStore } from "../../src/lib/auth-store";
import { needsProfileSetup } from "../../src/lib/profile-setup";
import { usePhoneOtpRequired, useSmsOtpEnabled } from "../../src/lib/site-theme-context";

type Step = "details" | "phone-code" | "email-link";

// Shown straight after sign-in until the shopper has given a name and a
// verified other contact. There is deliberately no skip, except that while a
// super admin has the phone code switched off (OTP delivery down) the number
// is saved unverified and the shopper goes straight in.
export default function CompleteProfileScreen() {
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const setUser = useAuthStore((state) => state.setUser);
  const phoneOtpRequired = usePhoneOtpRequired();
  const smsOtpEnabled = useSmsOtpEnabled();

  const [step, setStep] = useState<Step>("details");
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState("");
  // Null until edited, so the box shows the number already on the account.
  const [editedPhone, setEditedPhone] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [channel, setChannel] = useState<OtpChannel>("whatsapp");
  const [invalid, setInvalid] = useState<string | null>(null);

  const needPhone = !user?.phone || !user?.phoneVerified;
  // A number saved earlier without a code is proven rather than retyped.
  const phoneToVerify = editedPhone ?? user?.phone ?? "";

  const finish = (updated: User) => {
    setUser(updated);
    router.replace("/(tabs)");
  };

  // Saves the name, then sends whatever proof the missing contact needs.
  const sendProof = useMutation({
    mutationFn: async (via: OtpChannel) => {
      await updateProfile({ name: name.trim() });
      if (needPhone && !phoneOtpRequired) {
        return savePhone({ phone: phoneToVerify });
      }
      if (needPhone) {
        await requestContactChange({ kind: "phone", phone: phoneToVerify, channel: via });
        return "phone-code" as const;
      }
      await requestContactChange({ kind: "email", email: email.trim() });
      return "email-link" as const;
    },
    onSuccess: (next, via) => {
      // Saved without a code: done, unless a phone-only account still owes an
      // email.
      if (typeof next !== "string") {
        if (next.email) finish(next);
        else setUser(next);
        return;
      }
      setChannel(via);
      setCode("");
      setStep(next);
    },
  });

  const confirmPhone = useMutation({
    mutationFn: () =>
      confirmContactChange({ kind: "phone", phone: phoneToVerify, code: code.trim() }),
    onSuccess: (updated) => {
      // An email-signup shopper is done once the phone is proven; a phone-only
      // one still has to confirm an email, which is asked for next.
      if (!updated.email) {
        setUser(updated);
        setStep("details");
        return;
      }
      finish(updated);
    },
  });

  // The emailed link confirms in the browser or in this app; this asks the
  // server whether that has happened yet.
  const checkEmail = useMutation({
    mutationFn: async () => {
      const data = await apiFetch<{ user: User }>("/api/auth/me");
      if (!data.user.email) throw new Error("Not confirmed yet. Open the link we emailed you first.");
      return data.user;
    },
    onSuccess: finish,
  });

  if (status === "loading") return null;
  if (!user) return <Redirect href="/(auth)/login" />;
  // The settings arrived after a gate sent the shopper here, and the code has
  // been switched off: a number already saved is enough.
  if (step === "details" && !needsProfileSetup(user, phoneOtpRequired)) {
    return <Redirect href="/(tabs)" />;
  }

  const submitDetails = (via: OtpChannel) => {
    if (!name.trim()) return setInvalid("Enter your name");
    if (needPhone) {
      const parsed = SavePhoneSchema.safeParse({ phone: phoneToVerify });
      if (!parsed.success) {
        return setInvalid(parsed.error.issues[0]?.message ?? "Enter a valid mobile number");
      }
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setInvalid("Enter a valid email address");
    }
    setInvalid(null);
    sendProof.mutate(via);
  };

  if (step === "phone-code") {
    const label = channel === "whatsapp" ? "WhatsApp" : "SMS";
    return (
      <AuthShell>
        <Text className="text-center text-2xl font-bold text-gray-900">Verify your number</Text>
        <Text className="text-center text-sm text-gray-500">
          Enter the 6-digit code we sent on {label} to{" "}
          <Text className="font-semibold text-gray-900">{phoneToVerify}</Text>.
        </Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder="123456"
          keyboardType="number-pad"
          maxLength={6}
          className={inputClass}
          testID="complete-code"
        />
        {confirmPhone.isError || sendProof.isError ? (
          <Text className="text-sm text-red-600">
            {(confirmPhone.error ?? sendProof.error)?.message}
          </Text>
        ) : null}
        <Pressable
          onPress={() => confirmPhone.mutate()}
          disabled={confirmPhone.isPending || code.trim().length !== 6}
          className={primaryButtonClass}
          testID="complete-verify"
        >
          <Text className="font-semibold text-white">
            {confirmPhone.isPending ? "Verifying…" : "Verify"}
          </Text>
        </Pressable>
        {/* No SMS offered until a super admin switches SMS codes on. */}
        {smsOtpEnabled || channel === "sms" ? (
          <Pressable
            onPress={() => sendProof.mutate(channel === "whatsapp" ? "sms" : "whatsapp")}
            disabled={sendProof.isPending}
            className={secondaryButtonClass}
          >
            <Text className="font-semibold text-gray-900">
              {channel === "whatsapp" ? "Send code by SMS instead" : "Send code on WhatsApp instead"}
            </Text>
          </Pressable>
        ) : null}
        <Pressable onPress={() => setStep("details")}>
          <Text className="text-center text-sm text-gray-500">Change number</Text>
        </Pressable>
      </AuthShell>
    );
  }

  if (step === "email-link") {
    return (
      <AuthShell>
        <Text className="text-center text-2xl font-bold text-gray-900">Confirm your email</Text>
        <Text className="text-center text-sm text-gray-500" testID="profile-email-link-sent">
          We&apos;ve sent a confirmation link to{" "}
          <Text className="font-semibold text-gray-900">{email.trim()}</Text>. Open it, then come
          back and tap Continue.
        </Text>
        {checkEmail.isError || sendProof.isError ? (
          <Text className="text-sm text-red-600">
            {(checkEmail.error ?? sendProof.error)?.message}
          </Text>
        ) : null}
        <Pressable
          onPress={() => checkEmail.mutate()}
          disabled={checkEmail.isPending}
          className={primaryButtonClass}
          testID="profile-continue"
        >
          <Text className="font-semibold text-white">
            {checkEmail.isPending ? "Checking…" : "Continue"}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => sendProof.mutate("whatsapp")}
          disabled={sendProof.isPending}
          className={secondaryButtonClass}
        >
          <Text className="font-semibold text-gray-900">Resend link</Text>
        </Pressable>
        <Pressable onPress={() => setStep("details")}>
          <Text className="text-center text-sm text-gray-500">Use a different email</Text>
        </Pressable>
      </AuthShell>
    );
  }

  const error = invalid ?? sendProof.error?.message ?? null;

  return (
    <AuthShell>
      <Text className="text-center text-2xl font-bold text-gray-900">Complete your profile</Text>
      <Text className="text-center text-sm text-gray-500">
        A few details before you start shopping.
      </Text>

      <View className="gap-1">
        <Text className="text-sm font-medium text-gray-800">Name</Text>
        <TextInput
          value={name}
          onChangeText={(value) => {
            setName(value);
            setInvalid(null);
          }}
          placeholder="Your name"
          autoComplete="name"
          autoCapitalize="words"
          maxLength={120}
          className={inputClass}
          testID="complete-name"
        />
      </View>

      {needPhone ? (
        <View className="gap-1">
          <Text className="text-sm font-medium text-gray-800">Mobile number</Text>
          <PhoneField
            value={phoneToVerify}
            onChange={(next) => {
              setEditedPhone(next);
              setInvalid(null);
            }}
            testID="complete-phone"
          />
          {phoneOtpRequired ? (
            <Text className="text-xs text-gray-500">We&apos;ll send a code to verify it.</Text>
          ) : null}
        </View>
      ) : (
        <View className="gap-1">
          <Text className="text-sm font-medium text-gray-800">Email address</Text>
          <TextInput
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setInvalid(null);
            }}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            className={inputClass}
            testID="complete-email"
          />
          <Text className="text-xs text-gray-500">We&apos;ll email a link to confirm it.</Text>
        </View>
      )}

      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}

      <Pressable
        onPress={() => submitDetails("whatsapp")}
        disabled={sendProof.isPending}
        className={primaryButtonClass}
        testID="complete-submit"
      >
        <Text className="font-semibold text-white">
          {sendProof.isPending
            ? "Sending…"
            : needPhone
              ? phoneOtpRequired
                ? "Send code"
                : "Continue"
              : "Send link"}
        </Text>
      </Pressable>
    </AuthShell>
  );
}
