import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { SavePhoneSchema, formatPhone } from "@geekbase-labs/shared-types";

import { SignInRequired, primaryButtonClass } from "../../src/components/account/sign-in-required";
import { savePhone } from "../../src/lib/account-api";
import { useAuthStore } from "../../src/lib/auth-store";
import { PhoneField } from "../../src/components/ui/phone-field";
import { KeyboardAwareScrollView } from "../../src/components/ui/keyboard-aware-scroll-view";

export default function ChangePhoneScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "Mobile number" }} />
      <ChangePhone />
    </SignInRequired>
  );
}

// The number is saved as typed, without an OTP, so that saving it never waits
// on code delivery. It stays marked unverified, and the backend will not let it
// sign anyone in until it is proven with a code (verify-phone).
function ChangePhone() {
  const user = useAuthStore((state) => state.user)!;
  const setUser = useAuthStore((state) => state.setUser);
  const [phone, setPhone] = useState("");
  const [invalid, setInvalid] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (next: string) => savePhone({ phone: next }),
    onSuccess: (updated) => {
      setUser(updated);
      router.back();
    },
  });

  const submit = () => {
    const parsed = SavePhoneSchema.safeParse({ phone });
    if (!parsed.success) {
      setInvalid(parsed.error.issues[0]?.message ?? "Enter a valid mobile number");
      return;
    }
    setInvalid(null);
    save.mutate(parsed.data.phone);
  };

  const error = invalid ?? save.error?.message ?? null;

  return (
    <KeyboardAwareScrollView className="flex-1 bg-white" contentContainerStyle={{ padding: 20, gap: 16 }}>
      {user.phone ? (
        <Text className="text-sm text-neutral-500">
          Current number: <Text className="font-medium text-neutral-900">{formatPhone(user.phone)}</Text>
          {user.phoneVerified ? null : <Text className="text-neutral-500"> (not verified)</Text>}
        </Text>
      ) : null}
      <View className="gap-1">
        <Text className="text-sm font-medium text-neutral-800">New mobile number</Text>
        <PhoneField
          value={phone}
          onChange={(next) => {
            setPhone(next);
            setInvalid(null);
          }}
          testID="new-phone"
        />
      </View>
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      <Pressable
        onPress={submit}
        disabled={save.isPending || !phone.trim()}
        className={primaryButtonClass}
        testID="save-phone"
      >
        <Text className="font-semibold text-white">{save.isPending ? "Saving…" : "Save number"}</Text>
      </Pressable>
    </KeyboardAwareScrollView>
  );
}
