import {
  PROFILE_FIELD_LABELS,
  type FitProfile,
  type ProfileField,
  type RewardsStatus,
  type User,
} from "@geekbase-labs/shared-types";

import { formatPaise } from "./catalog-api";

// Pure, like the loyalty and coupon helpers: this repo has no React renderer,
// so what the rewards screens decide is tested here.

export function missingFieldsText(missing: readonly ProfileField[]): string {
  return missing.map((field) => PROFILE_FIELD_LABELS[field]).join(", ");
}

// "100 points = ₹50.00 off", from the server's own point value.
export function pointRateText(pointValueInPaise: number): string {
  return `100 points = ${formatPaise(100 * pointValueInPaise)} off`;
}

export type RewardRow = {
  key: "welcome" | "profile" | "app" | "share" | "purchase";
  title: string;
  points: number;
  done: boolean;
  detail: string;
};

// The ways to earn, in order; a bonus switched off (0 points) is left out.
export function rewardRows(rewards: RewardsStatus): RewardRow[] {
  const rows: RewardRow[] = [];
  const verifyText = "Verify your email or mobile number to get it";
  const { welcome, profile, appOrder, shareRewardPoints, purchaseRewardPoints = 0 } = rewards;

  if (welcome.points > 0) {
    rows.push({
      key: "welcome",
      title: "Welcome bonus",
      points: welcome.points,
      done: welcome.claimed,
      detail: welcome.claimed ? "Added to your points" : verifyText,
    });
  }
  if (profile.points > 0) {
    rows.push({
      key: "profile",
      title: "Complete your profile",
      points: profile.points,
      done: profile.claimed,
      detail: profile.claimed
        ? "Added to your points"
        : profile.missing.length > 0
          ? `Still needed: ${missingFieldsText(profile.missing)}`
          : verifyText,
    });
  }
  if (appOrder.points > 0) {
    rows.push({
      key: "app",
      title: "First order on the app",
      points: appOrder.points,
      done: appOrder.claimed,
      detail: appOrder.claimed
        ? "Added to your points"
        : "Paid when your first order placed in this app is delivered",
    });
  }
  if (purchaseRewardPoints > 0) {
    rows.push({
      key: "purchase",
      title: "Every order",
      points: purchaseRewardPoints,
      done: false,
      detail: "Added once an order is delivered and its return window has closed",
    });
  }
  if (shareRewardPoints > 0) {
    rows.push({
      key: "share",
      title: "Share products",
      points: shareRewardPoints,
      done: false,
      detail: "For every delivered order placed through a product link you shared",
    });
  }
  return rows;
}

// The profile prompt shows until the bonus is had, and never while it is off.
export function showProfileBanner(rewards: RewardsStatus | undefined): boolean {
  return Boolean(rewards && rewards.profile.points > 0 && !rewards.profile.claimed);
}

// ---------- the roadmap ----------

export type RoadmapStatus = "done" | "current" | "upcoming";

export type RoadmapStep = {
  key: RewardRow["key"] | "goal";
  title: string;
  points: number | null;
  detail: string;
  status: RoadmapStatus;
  cta: { label: string; href: "/account/profile" | "/account/addresses" | "/" } | null;
};

// The journey on the account tab: each bonus that is on, then the point where
// the balance can be spent. The first earning step not yet done is "current",
// the one the screen pushes the shopper towards.
export function roadmapSteps(rewards: RewardsStatus): RoadmapStep[] {
  const rows = rewardRows(rewards);
  const { profile } = rewards;
  const { unlocked, toGo } = redeemProgress(rewards);

  const steps: (Omit<RoadmapStep, "status"> & { done: boolean })[] = rows.map((row) => ({
    key: row.key,
    title: row.title,
    points: row.points,
    detail: row.detail,
    done: row.done,
    cta: row.done
      ? null
      : row.key === "welcome"
        ? { label: "Verify now", href: "/account/profile" }
        : row.key === "profile"
          ? {
              label: "Complete now",
              href:
                profile.missing.length === 1 && profile.missing[0] === "address"
                  ? "/account/addresses"
                  : "/account/profile",
            }
          : row.key === "app" || row.key === "purchase"
            ? { label: "Shop now", href: "/" }
            : { label: "Start sharing", href: "/" },
  }));
  steps.push({
    key: "goal",
    title: `Unlock ${formatPaise(100 * rewards.pointValueInPaise)} off`,
    points: null,
    detail: unlocked ? "Your points are ready to use at checkout" : `${toGo} more points to go`,
    done: unlocked,
    cta: null,
  });

  let currentTaken = false;
  return steps.map(({ done, ...step }) => {
    let status: RoadmapStatus = done ? "done" : "upcoming";
    if (!done && !currentTaken && step.key !== "goal") {
      status = "current";
      currentTaken = true;
    }
    return { ...step, status };
  });
}

// How far the balance is towards the minimum that can be spent.
export function redeemProgress(rewards: Pick<RewardsStatus, "balance" | "minRedeemPoints">): {
  percent: number;
  toGo: number;
  unlocked: boolean;
} {
  const { balance, minRedeemPoints } = rewards;
  if (minRedeemPoints <= 0) return { percent: 100, toGo: 0, unlocked: true };
  return {
    percent: Math.min(100, Math.round((balance / minRedeemPoints) * 100)),
    toGo: Math.max(0, minRedeemPoints - balance),
    unlocked: balance >= minRedeemPoints,
  };
}

// The rewards panel shows while any bonus is on, or while there are points to see.
export function showRewardsPanel(rewards: RewardsStatus | undefined): boolean {
  if (!rewards) return false;
  return rewardRows(rewards).length > 0 || rewards.balance > 0;
}

// ---------- the profile form ----------

export type ProfileDraft = {
  name: string;
  dateOfBirth: string;
  anniversaryDate: string;
  topSize: string;
  bottomSize: string;
  fitStyle: string;
};

export function profileDraftFrom(user: User): ProfileDraft {
  return {
    name: user.name ?? "",
    dateOfBirth: user.dateOfBirth ?? "",
    anniversaryDate: user.anniversaryDate ?? "",
    topSize: user.fitProfile?.topSize ?? "",
    bottomSize: user.fitProfile?.bottomSize ?? "",
    fitStyle: user.fitProfile?.fitStyle ?? "",
  };
}

// Only what changed is sent. Blank fields are cleared; a fit with nothing
// picked is no fit at all. The result is checked by UpdateProfileSchema.
export function profileChanges(draft: ProfileDraft, saved: ProfileDraft): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  if (draft.name.trim() !== saved.name.trim()) changes.name = draft.name.trim() || null;
  if (draft.dateOfBirth !== saved.dateOfBirth) changes.dateOfBirth = draft.dateOfBirth || null;
  if (draft.anniversaryDate !== saved.anniversaryDate) {
    changes.anniversaryDate = draft.anniversaryDate || null;
  }
  if (
    draft.topSize !== saved.topSize ||
    draft.bottomSize !== saved.bottomSize ||
    draft.fitStyle !== saved.fitStyle
  ) {
    const fit = {
      topSize: draft.topSize || null,
      bottomSize: draft.bottomSize || null,
      fitStyle: draft.fitStyle || null,
    };
    changes.fitProfile = fit.topSize || fit.bottomSize || fit.fitStyle ? (fit as FitProfile) : null;
  }
  return changes;
}

// A chip tapped twice is un-picked.
export function toggleChoice(current: string, picked: string): string {
  return current === picked ? "" : picked;
}
