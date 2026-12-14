import type {
  OwnerDashboard,
  OwnerDashboardRange,
  OwnerMe,
} from "@geekbase-labs/shared-types";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "./api-client";
import { useAuthStore } from "./auth-store";

// A product owner is matched by the verified email on the signed-in account;
// everyone else gets owner: null and never sees the owner screen.
export function getOwnerMe(): Promise<OwnerMe> {
  return apiFetch<OwnerMe>("/api/owner/me");
}

export function getOwnerDashboard(range: OwnerDashboardRange): Promise<OwnerDashboard> {
  return apiFetch<OwnerDashboard>(`/api/owner/dashboard?range=${range}`);
}

export function useOwnerMe() {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: ["owner", "me", userId],
    queryFn: getOwnerMe,
    enabled: userId !== null,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
}

export function useOwnerDashboard(range: OwnerDashboardRange, enabled: boolean) {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: ["owner", "dashboard", userId, range],
    queryFn: () => getOwnerDashboard(range),
    enabled: enabled && userId !== null,
    placeholderData: (previous) => previous,
    retry: false,
  });
}
