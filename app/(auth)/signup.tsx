import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Link, router } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import {
  RequestOtpSchema,
  SignupEmailSchema,
  type RequestOtpInput,
  type SignupEmailInput,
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
import { requestOtp, signupWithEmail } from "../../src/lib/auth-api";
import { ReferralCodeField } from "../../src/components/auth/referral-code-field";
import { signupReferralCode } from "../../src/lib/referral";
import { PhoneField } from "../../src/components/ui/phone-field";

export default function SignupScreen() {
  // Mobile first: an OTP asks nothing of the shopper but the phone in hand.
  const [method, setMethod] = useState<AuthMethod>("phone");
  const [emailSignupSuccess, setEmailSignupSuccess] = useState(false);
  const [signedUpEmail, setSignedUpEmail] = useState("");
  // Held on the screen rather than in either form: the same code has to reach an
  // email signup and a phone signup, and the phone path only claims it on the
  // next screen, at OTP verification.
  const [referralCode, setReferralCode] = useState("");
  const [referralError, setReferralError] = useState<string | null>(null);

  const emailForm = useForm<SignupEmailInput>({
    resolver: zodResolver(SignupEmailSchema),
    defaultValues: { email: "", password: "" },
  });

  const phoneForm = useForm<RequestOtpInput>({
    resolver: zodResolver(RequestOtpSchema),
    // WhatsApp first; the OTP screen offers SMS as the fallback.
    defaultValues: { phone: "", channel: "whatsapp" },
  });

  const signupEmailMutation = useMutation({
    mutationFn: signupWithEmail,
    onSuccess: (_, variables) => {
      setSignedUpEmail(variables.email);
      setEmailSignupSuccess(true);
    },
  });

  const requestOtpMutation = useMutation({
    mutationFn: requestOtp,
    onSuccess: (_, variables) => {
      const referral = signupReferralCode(referralCode);
      router.push({
        pathname: "/(auth)/otp-verify",
        params: {
          phone: variables.phone,
          channel: variables.channel,
          // Carried to the next screen because that is where the account is
          // actually created, and attribution is claimed at creation.
          ...(referral.ok && referral.code ? { referralCode: referral.code } : {}),
        },
      });
    },
  });

  // A code that cannot be a code is refused here rather than at the server: the
  // signup would succeed either way, and the shopper would silently lose the
  // attribution they were sent a link for.
  function withReferral<T extends object>(submit: (data: T & { referralCode?: string }) => void) {
    return (data: T) => {
      const referral = signupReferralCode(referralCode);
      if (!referral.ok) {
        setReferralError(referral.error);
        return;
      }
      setReferralError(null);
      submit({ ...data, ...(referral.code ? { referralCode: referral.code } : {}) });
    };
  }

  if (emailSignupSuccess) {
    return (
      <AuthShell>
        <Text
          testID="signup-verify-notice"
          className="text-center text-2xl font-bold text-gray-900"
        >
          Verify Your Email
        </Text>
        <Text className="text-center text-sm text-gray-500">
          We have sent a verification link to{" "}
          <Text className="font-semibold text-gray-900">{signedUpEmail}</Text>. Please check your
          inbox and tap the link to activate your account.
        </Text>
        <Link href="/(auth)/login" asChild>
          <Pressable className="mt-2 items-center rounded-lg bg-orange-500 py-3">
            <Text className="text-base font-semibold text-white">Go to Login</Text>
          </Pressable>
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell showPerks>
      <AuthHeading title="Create your account">Your mobile number is all it takes.</AuthHeading>

      <AuthMethodTabs
        method={method}
        onChange={(next) => {
          setMethod(next);
          if (next === "phone") requestOtpMutation.reset();
          else signupEmailMutation.reset();
        }}
      />

      {/* Keyed so a tab switch remounts the inputs: reusing the phone field's
          native view for the email field kept a stale Android IME session
          and swallowed keystrokes (the same fix as on the login screen). */}
      {method === "email" ? (
        <View key={method} className="gap-5">
          {signupEmailMutation.isError && (
            <Text className="text-sm font-medium text-red-600">
              {signupEmailMutation.error.message}
            </Text>
          )}

          <View className="gap-2">
            <Text className="text-sm font-medium text-gray-900">Email Address</Text>
            <Controller
              control={emailForm.control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  testID="signup-email"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="name@example.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  className={authInputClass}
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
            <Text className="text-sm font-medium text-gray-900">Password</Text>
            <Controller
              control={emailForm.control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  testID="signup-password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Minimum 8 characters"
                  secureTextEntry
                  autoComplete="new-password"
                  textContentType="newPassword"
                  autoCapitalize="none"
                  className={authInputClass}
                />
              )}
            />
            {emailForm.formState.errors.password && (
              <Text className="text-xs font-medium text-red-600">
                {emailForm.formState.errors.password.message}
              </Text>
            )}
          </View>

          <ReferralCodeField
            value={referralCode}
            onChange={setReferralCode}
            error={referralError}
          />

          <SubmitButton
            onPress={emailForm.handleSubmit(
              withReferral((data: SignupEmailInput) => signupEmailMutation.mutate(data)),
            )}
            testID="signup-submit"
            label="Sign Up with Email"
            pending={signupEmailMutation.isPending}
            pendingLabel="Creating account…"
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

          <ReferralCodeField
            value={referralCode}
            onChange={setReferralCode}
            error={referralError}
          />

          <SubmitButton
            onPress={phoneForm.handleSubmit(
              withReferral((data: RequestOtpInput) =>
                requestOtpMutation.mutate({ phone: data.phone, channel: data.channel }),
              ),
            )}
            motion="send"
            label="Send OTP on WhatsApp"
            pending={requestOtpMutation.isPending}
            pendingLabel="Sending OTP…"
          />
        </View>
      )}

      <ConsentNotice />

      <AuthSwitch question="Already have an account?" action="Sign In" href="/(auth)/login" />
    </AuthShell>
  );
}
