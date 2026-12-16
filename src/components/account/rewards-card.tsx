import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";

import { formatPaise } from "../../lib/catalog-api";
import {
  missingFieldsText,
  pointRateText,
  redeemProgress,
  roadmapSteps,
  showProfileBanner,
  showRewardsPanel,
  type RoadmapStep,
} from "../../lib/rewards";
import { useRewards } from "../../lib/use-loyalty";

const NAVY = "#0b1f5c";
const ORANGE = "#f96a0b";

const STEP_ICONS: Record<RoadmapStep["key"], keyof typeof Ionicons.glyphMap> = {
  welcome: "sparkles-outline",
  profile: "person-outline",
  app: "phone-portrait-outline",
  purchase: "bag-handle-outline",
  share: "share-social-outline",
  goal: "trophy-outline",
};

// The rewards panel at the top of the account tab: the balance, how far it is
// from being spendable, and the roadmap of ways to earn more.
export function RewardsCard() {
  const { rewards } = useRewards();
  if (!rewards || !showRewardsPanel(rewards)) return null;
  const steps = roadmapSteps(rewards);
  const earning = steps.length > 1;
  const { percent, toGo } = redeemProgress(rewards);
  const unlockValue = formatPaise(100 * rewards.pointValueInPaise);

  return (
    <View testID="rewards-card" className="gap-4 rounded-3xl p-5" style={{ backgroundColor: NAVY }}>
      <View className="gap-0.5">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="gift-outline" size={16} color={ORANGE} />
          <Text className="text-sm font-semibold text-white/80">Loyalty points</Text>
        </View>
        <Text testID="rewards-balance" className="text-4xl font-extrabold text-white">
          {rewards.balance}
        </Text>
        <Text className="text-sm text-white/80">
          Worth {formatPaise(rewards.balance * rewards.pointValueInPaise)} at checkout
        </Text>
      </View>

      {rewards.minRedeemPoints > 0 ? (
        <View className="gap-1.5">
          <View testID="rewards-progress" className="h-2.5 overflow-hidden rounded-full bg-white/15">
            <View className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: ORANGE }} />
          </View>
          <Text className="text-xs font-semibold text-white">
            {toGo > 0 ? `${toGo} more to unlock ${unlockValue} off` : "Ready to use at checkout"}
          </Text>
        </View>
      ) : null}

      {earning ? (
        <View className="gap-3 rounded-2xl bg-white/10 p-4">
          <Text className="text-sm font-semibold text-white">Your rewards roadmap</Text>
          <View>
            {steps.map((step, index) => (
              <StepRow key={step.key} step={step} last={index === steps.length - 1} />
            ))}
          </View>
        </View>
      ) : null}

      <Text className="text-xs text-white/70">
        {`${pointRateText(rewards.pointValueInPaise)}. Points can be used once you have ${rewards.minRedeemPoints}.`}
      </Text>
    </View>
  );
}

function StepRow({ step, last }: { step: RoadmapStep; last: boolean }) {
  const { status } = step;
  const done = status === "done";
  const current = status === "current";

  return (
    <View testID={`reward-${step.key}`} className="flex-row gap-3">
      {/* The node and the road down to the next stop. */}
      <View className="items-center">
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={
            done
              ? { backgroundColor: ORANGE }
              : current
                ? { backgroundColor: "#ffffff", borderWidth: 3, borderColor: ORANGE }
                : { borderWidth: 2, borderColor: "rgba(255,255,255,0.4)" }
          }
        >
          <Ionicons
            name={done ? "checkmark" : STEP_ICONS[step.key]}
            size={20}
            color={done ? "#ffffff" : current ? ORANGE : "rgba(255,255,255,0.7)"}
          />
        </View>
        {!last ? (
          <View
            className="my-1 w-0.5 flex-1"
            style={{ backgroundColor: done ? ORANGE : "rgba(255,255,255,0.25)" }}
          />
        ) : null}
      </View>

      <View className={`flex-1 gap-1 ${last ? "" : "pb-5"}`}>
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className={`text-base font-semibold ${status === "upcoming" ? "text-white/80" : "text-white"}`}>
            {step.title}
          </Text>
          {step.points !== null ? (
            <View
              className="rounded-full px-2 py-0.5"
              style={{ backgroundColor: done ? "rgba(255,255,255,0.15)" : ORANGE }}
            >
              <Text className="text-xs font-bold text-white">{`+${step.points} points`}</Text>
            </View>
          ) : null}
        </View>
        <Text className="text-xs text-white/70">{step.detail}</Text>
        {step.cta && !done ? (
          <Link href={step.cta.href} asChild>
            <Pressable
              testID={`reward-${step.key}-cta`}
              className="mt-1 flex-row items-center gap-1 self-start rounded-full px-3 py-1.5"
              style={{ backgroundColor: current ? ORANGE : "rgba(255,255,255,0.15)" }}
            >
              <Text className="text-xs font-semibold text-white">{step.cta.label}</Text>
              <Ionicons name="arrow-forward" size={13} color="#ffffff" />
            </Pressable>
          </Link>
        ) : null}
      </View>
    </View>
  );
}

// The prompt at the top of the profile screen until the bonus is had.
export function ProfileRewardBanner() {
  const { rewards } = useRewards();
  if (!rewards || !showProfileBanner(rewards)) return null;
  const { missing, points } = rewards.profile;

  return (
    <View
      testID="profile-reward-banner"
      className="flex-row items-start gap-3 rounded-2xl p-4"
      style={{ backgroundColor: NAVY }}
    >
      <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: ORANGE }}>
        <Ionicons name="gift-outline" size={18} color="#ffffff" />
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-sm font-semibold text-white">
          {`Complete your profile to get ${points} reward points`}
        </Text>
        <Text className="text-sm text-white/80">
          {missing.length > 0
            ? `Still needed: ${missingFieldsText(missing)}.`
            : "Verify your email or mobile number to receive them."}
        </Text>
        {missing.includes("address") ? (
          <Link href="/account/addresses" asChild>
            <Pressable
              testID="profile-reward-add-address"
              className="mt-1 self-start rounded-full px-3 py-1.5"
              style={{ backgroundColor: ORANGE }}
            >
              <Text className="text-xs font-semibold text-white">Add an address</Text>
            </Pressable>
          </Link>
        ) : null}
      </View>
    </View>
  );
}
