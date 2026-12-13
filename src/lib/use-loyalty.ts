import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "./auth-store";
import { getLoyaltyBalance, getRewards } from "./loyalty-api";

export const LOYALTY_BALANCE_KEY = ["loyalty", "balance"] as const;
export const REWARDS_KEY = ["loyalty", "rewards"] as const;

export function useLoyaltyBalance() {
  const query = useQuery({
    queryKey: LOYALTY_BALANCE_KEY,
    queryFn: getLoyaltyBalance,
    // A signed-out shopper has no balance to read, and a failed read must not
    // retry its way through checkout.
    retry: false,
  });

  return { balance: query.data, isLoading: query.isLoading };
}

export function useRewards() {
  // Keyed on what the profile bonus depends on, so a new phone, email or date
  // of birth reads the rewards again on its own.
  const user = useAuthStore((state) => state.user);
  const query = useQuery({
    queryKey: [
      ...REWARDS_KEY,
      user?.id,
      user?.name,
      user?.email,
      user?.phone,
      user?.emailVerified,
      user?.phoneVerified,
      user?.dateOfBirth,
    ],
    queryFn: getRewards,
    enabled: Boolean(user),
    retry: false,
  });

  return { rewards: query.data, isLoading: query.isLoading };
}
