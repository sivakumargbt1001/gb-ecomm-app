import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Link, Stack } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BOTTOM_SIZES,
  FIT_STYLES,
  FIT_STYLE_LABELS,
  TOP_SIZES,
  UpdateProfileSchema,
} from "@geekbase-labs/shared-types";

import {
  SignInRequired,
  inputClass,
  primaryButtonClass,
} from "../../src/components/account/sign-in-required";
import { updateProfile } from "../../src/lib/account-api";
import { useAuthStore } from "../../src/lib/auth-store";
import { KeyboardAwareScrollView } from "../../src/components/ui/keyboard-aware-scroll-view";
import { DateField, toIsoDate } from "../../src/components/sourcing/date-field";
import { ProfileRewardBanner } from "../../src/components/account/rewards-card";
import {
  profileChanges,
  profileDraftFrom,
  toggleChoice,
  type ProfileDraft,
} from "../../src/lib/rewards";

function Chips({
  label,
  options,
  value,
  onChange,
  labels,
  testID,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  labels?: Record<string, string>;
  testID: string;
}) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-neutral-800">{label}</Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map((option) => {
          const picked = option === value;
          return (
            <Pressable
              key={option}
              testID={`${testID}-${option}`}
              accessibilityRole="button"
              accessibilityState={{ selected: picked }}
              onPress={() => onChange(toggleChoice(value, option))}
              className={`rounded-full border px-3 py-1.5 ${
                picked ? "border-orange-500 bg-orange-50" : "border-neutral-300 bg-white"
              }`}
            >
              <Text className={`text-sm ${picked ? "font-semibold text-orange-600" : "text-neutral-700"}`}>
                {labels?.[option] ?? option}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ContactRow({
  label,
  value,
  verified,
  href,
  verifyHref,
  testID,
}: {
  label: string;
  value: string | null;
  verified: boolean;
  href: "/account/change-email" | "/account/change-phone";
  verifyHref?: "/account/verify-phone";
  testID: string;
}) {
  return (
    <View className="flex-row items-center justify-between gap-3 py-3" testID={testID}>
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-medium text-neutral-900">{label}</Text>
        <Text className="text-sm text-neutral-500">
          {value ?? "Not added yet"}
          {value && verified ? "  ✓" : ""}
        </Text>
        {value && !verified && verifyHref ? (
          <Text className="text-xs text-neutral-500">Not verified</Text>
        ) : null}
      </View>
      {value && !verified && verifyHref ? (
        <Link href={verifyHref} asChild>
          <Pressable className="rounded-lg bg-orange-500 px-3 py-2" testID={`${testID}-verify`}>
            <Text className="text-sm font-semibold text-white">Verify now</Text>
          </Pressable>
        </Link>
      ) : null}
      <Link href={href} asChild>
        <Pressable className="rounded-lg border border-neutral-300 px-3 py-2">
          <Text className="text-sm font-medium text-neutral-900">{value ? "Change" : "Add"}</Text>
        </Pressable>
      </Link>
    </View>
  );
}

export default function ProfileScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "Profile" }} />
      <ProfileForm />
    </SignInRequired>
  );
}

function ProfileForm() {
  const user = useAuthStore((state) => state.user)!;
  const setUser = useAuthStore((state) => state.setUser);
  const queryClient = useQueryClient();
  // What the server last confirmed, and what is on screen now.
  const [base, setBase] = useState<ProfileDraft>(() => profileDraftFrom(user));
  const [draft, setDraft] = useState<ProfileDraft>(base);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const today = toIsoDate(new Date());

  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      setUser(updated);
      const next = profileDraftFrom(updated);
      setBase(next);
      setDraft(next);
      setSaved(true);
      // The save may have paid the profile bonus.
      void queryClient.invalidateQueries({ queryKey: ["loyalty"] });
    },
  });

  const changes = profileChanges(draft, base);
  const dirty = Object.keys(changes).length > 0;

  const set = (patch: Partial<ProfileDraft>) => {
    setSaved(false);
    setDraft((current) => ({ ...current, ...patch }));
  };

  const submit = () => {
    const parsed = UpdateProfileSchema.safeParse(changes);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check the details and try again");
      return;
    }
    setFormError(null);
    save.mutate(parsed.data);
  };

  return (
    <KeyboardAwareScrollView className="flex-1 bg-white" contentContainerStyle={{ padding: 20, gap: 24 }}>
      <ProfileRewardBanner />
      <View className="gap-3 rounded-xl border border-neutral-200 p-4">
        <Text className="text-base font-bold text-[#0b1f5c]">Personal details</Text>
        <View className="gap-1">
          <Text className="text-sm font-medium text-neutral-800">Name</Text>
          <TextInput
            value={draft.name}
            onChangeText={(value) => set({ name: value })}
            placeholder="Your name"
            autoComplete="name"
            autoCapitalize="words"
            maxLength={120}
            className={inputClass}
            testID="profile-name"
          />
        </View>
        <DateField
          label="Date of birth"
          value={draft.dateOfBirth}
          onChange={(value) => set({ dateOfBirth: value })}
          maximumDate={today}
          initialDate="2000-01-01"
          placeholder="Pick your date of birth"
          testID="profile-dob"
        />
        <DateField
          label="Anniversary (optional)"
          value={draft.anniversaryDate}
          onChange={(value) => set({ anniversaryDate: value })}
          maximumDate={today}
          placeholder="Pick a date"
          testID="profile-anniversary"
        />

        <View className="gap-3 border-t border-neutral-100 pt-3">
          <View className="gap-0.5">
            <Text className="text-sm font-bold text-[#0b1f5c]">Your fit (optional)</Text>
            <Text className="text-xs text-neutral-500">
              Save your usual sizes so we can show you products that fit.
            </Text>
          </View>
          <Chips
            label="Top size"
            options={TOP_SIZES}
            value={draft.topSize}
            onChange={(value) => set({ topSize: value })}
            testID="fit-top"
          />
          <Chips
            label="Bottom (waist, inches)"
            options={BOTTOM_SIZES}
            value={draft.bottomSize}
            onChange={(value) => set({ bottomSize: value })}
            testID="fit-bottom"
          />
          <Chips
            label="Preferred fit"
            options={FIT_STYLES}
            labels={FIT_STYLE_LABELS}
            value={draft.fitStyle}
            onChange={(value) => set({ fitStyle: value })}
            testID="fit-style"
          />
        </View>

        {formError || save.isError ? (
          <Text className="text-sm text-red-600">{formError ?? save.error?.message}</Text>
        ) : null}
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={submit}
            disabled={save.isPending || !dirty}
            className={`${primaryButtonClass} px-6`}
            testID="profile-save"
          >
            <Text className="font-semibold text-white">{save.isPending ? "Saving…" : "Save"}</Text>
          </Pressable>
          {saved && !dirty ? <Text className="text-sm text-neutral-500">Saved</Text> : null}
        </View>
      </View>

      <View className="rounded-xl border border-neutral-200 px-4 py-1">
        <Text className="pt-3 text-base font-bold text-[#0b1f5c]">Sign-in details</Text>
        <ContactRow
          label="Email"
          value={user.email}
          verified={user.emailVerified}
          href="/account/change-email"
          testID="contact-email"
        />
        <View className="h-px bg-neutral-100" />
        <ContactRow
          label="Mobile number"
          value={user.phone}
          verified={user.phoneVerified}
          href="/account/change-phone"
          verifyHref="/account/verify-phone"
          testID="contact-phone"
        />
      </View>
    </KeyboardAwareScrollView>
  );
}
