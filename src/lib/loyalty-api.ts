import type { LoyaltyBalance, RewardsStatus } from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

// Points belong to a signed-in shopper, so this rides the auth token the api
// client already carries — no guest identity is involved.
export async function getLoyaltyBalance(): Promise<LoyaltyBalance> {
  const data = await apiFetch<{ balance: LoyaltyBalance }>("/api/loyalty/me");
  return data.balance;
}

// The ways to earn (welcome, profile, share) and what the profile still needs.
// Reading it also pays any bonus the shopper has become due.
export async function getRewards(): Promise<RewardsStatus> {
  const data = await apiFetch<{ rewards: RewardsStatus }>("/api/loyalty/me/rewards");
  return data.rewards;
}
