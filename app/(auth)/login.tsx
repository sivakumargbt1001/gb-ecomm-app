import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Link, router } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  LoginEmailSchema,
  RequestOtpSchema,
  type LoginEmailInput,
  type RequestOtpInput,
} from "@geekbase-labs/shared-types";

import {
  AuthHeading,
  AuthMethodTabs,
  AuthShell,
  AuthSwitch,
  authInputClass,
  type AuthMethod,
} from "../../src/components/auth/auth-shell";
import { SubmitButton } from "../../src/components/auth/submit-button";
import { ConsentNotice } from "../../src/components/auth/consent-notice";
import { loginWithEmail, requestOtp } from "../../src/lib/auth-api";
import { setAuthToken } from "../../src/lib/api-client";
import { useAuthStore } from "../../src/lib/auth-store";
import { usePhoneOtpRequired } from "../../src/lib/site-theme-context";
import { settlePendingPhone, usePendingPhone } from "../../src/lib/pending-phone";
import { needsProfileSetup, routeAfterLogin } from "../../src/lib/profile-setup";
import { saveTokens } from "../../src/lib/token-storage";
import { mergeGuestCartAndRefresh } from "../../src/lib/use-cart";
import { PhoneField } from "../../src/components/ui/phone-field";

export default function LoginScreen() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);
  const phoneOtpRequired = usePhoneOtpRequired();
  // Mobile first: an OTP asks nothing of the shopper but the phone in hand.
  const [method, setMethod] = useState<AuthMethod>("phone");
  // The code screen comes back here when the number is saved but unverified:
  // that needs the email sign-in, so the email tab opens.
  const { pending: pendingPhone, setPending: setPendingPhone } = usePendingPhone();
  const [seenPending, setSeenPending] = useState<typeof pendingPhone>(null);
  if (pendingPhone !== seenPending) {
    setSeenPending(pendingPhone);
    if (pendingPhone) setMethod("email");
  }

  const emailForm = useForm<LoginEmailInput>({
    resolver: zodResolver(LoginEmailSchema),
    defaultValues: { email: "", password: "" },
  });

  const phoneForm = useForm<RequestOtpInput>({
    resolver: zodResolver(RequestOtpSchema),
    // WhatsApp first; the OTP screen offers SMS as the fallback.
    defaultValues: { phone: "", channel: "whatsapp" },
  });

  const loginEmailMutation = useMutation({
    mutationFn: loginWithEmail,
    onSuccess: async (result, variables) => {
      // An admin: the password was right and a code is in their inbox; the
      // next screen trades it for the session.
      if ("codeRequired" in result) {
        router.push({
          pathname: "/(auth)/admin-code",
          params: { challengeId: result.challengeId, email: variables.email },
        });
        return;
      }
      const { user: signedIn, tokens } = result;
      await saveTokens(tokens);
      setAuthToken(tokens.accessToken);
      const { user, unproven } = await settlePendingPhone(signedIn);
      setUser(user);
      void mergeGuestCartAndRefresh(queryClient);
      router.replace(routeAfterLogin(user, phoneOtpRequired));
      if (unproven && !needsProfileSetup(user, phoneOtpRequired)) router.push("/account/profile");
    },
  });

  const requestOtpMutation = useMutation({
    mutationFn: requestOtp,
    onSuccess: (_, variables) => {
      router.push({
        pathname: "/(auth)/otp-verify",
        params: { phone: variables.phone, channel: variables.channel },
      });
    },
  });

  return (
    <AuthShell showPerks>
      <AuthHeading title="Sign in">
        {method === "phone"
          ? "We'll send a one-time code to your WhatsApp."
          : "Use the email and password on your account."}
      </AuthHeading>

      <AuthMethodTabs
        method={method}
        onChange={(next) => {
          setMethod(next);
          if (next === "phone") {
            setPendingPhone(null);
            requestOtpMutation.reset();
          } else {
            loginEmailMutation.reset();
          }
        }}
      />

      {method === "email" ? (
        <View key={method} className="gap-5">
          {pendingPhone ? (
            <View className="rounded-lg bg-gray-100 p-3" testID="verify-phone-notice">
              <Text className="text-sm text-gray-900">
                <Text className="font-semibold">{pendingPhone.phone}</Text> is saved on an account
                but not verified yet. Sign in with that account&apos;s email to verify it now.
              </Text>
            </View>
          ) : null}
          {loginEmailMutation.isError && (
            <Text className="text-sm font-medium text-red-600">
              {loginEmailMutation.error.message}
            </Text>
          )}

          <View className="gap-2">
            <Text className="text-sm font-medium text-gray-900">Email Address</Text>
            <Controller
              control={emailForm.control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="name@example.com"
                  autoCapitalize="none"
                  // No autoCorrect={false} on email fields: Android 17
                  // rewrites the NO_SUGGESTIONS flag it sets, so RN sees a
                  // changed input type on every render and restarts the
                  // keyboard, which drops every keystroke. The email
                  // keyboard does not autocorrect anyway.
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  className={authInputClass}
                  testID="login-email"
                />
              )}
            />
            {emailForm.formState.errors.email && (
              <Text className="text-xs font-medium text-red-600">
                {emailForm.formState.errors.email.message}
              </Text>
            )}
          </View>

          <View className="gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-medium text-gray-900">Password</Text>
              <Link href="/(auth)/forgot-password" asChild>
                <Pressable>
                  <Text className="text-xs font-semibold text-gray-900">Forgot password?</Text>
                </Pressable>
              </Link>
            </View>
            <Controller
              control={emailForm.control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="••••••••"
                  secureTextEntry
                  autoComplete="password"
                  textContentType="password"
                  autoCapitalize="none"
                  className={authInputClass}
                  testID="login-password"
                />
              )}
            />
            {emailForm.formState.errors.password && (
              <Text className="text-xs font-medium text-red-600">
                {emailForm.formState.errors.password.message}
              </Text>
            )}
          </View>

          <SubmitButton
            onPress={emailForm.handleSubmit((data) => loginEmailMutation.mutate(data))}
            testID="login-submit"
            label="Log In with Email"
            pending={loginEmailMutation.isPending}
            pendingLabel="Logging in…"
          />
        </View>
      ) : (
        <View key={method} className="gap-5">
          {requestOtpMutation.isError && (
            <Text className="text-sm font-medium text-red-600">
              {requestOtpMutation.error.message}
            </Text>
          )}

          <View className="gap-2">
            <Text className="text-sm font-medium text-gray-900">Mobile number</Text>
            <Controller
              control={phoneForm.control}
              name="phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <PhoneField
                  value={value}
                  onChange={onChange}
                  onBlur={onBlur}
                  className="rounded-lg border border-gray-300"
                  testID="phone"
                />
              )}
            />
            {phoneForm.formState.errors.phone && (
              <Text className="text-xs font-medium text-red-600">
                {phoneForm.formState.errors.phone.message}
              </Text>
            )}
          </View>

          <SubmitButton
            onPress={phoneForm.handleSubmit((data) => requestOtpMutation.mutate(data))}
            motion="send"
            label="Send OTP on WhatsApp"
            pending={requestOtpMutation.isPending}
            pendingLabel="Sending OTP…"
          />
        </View>
      )}

      <ConsentNotice />

      <AuthSwitch question="New customer?" action="Create an Account" href="/(auth)/signup" />
    </AuthShell>
  );
}
