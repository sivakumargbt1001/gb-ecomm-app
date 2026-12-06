import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "./auth-store";
import { fetchPreferences, savePreferences } from "./preferences-api";

export const PREFERENCES_KEY = ["preferences"] as const;

// The shopper's saved interests; only asked for once someone is signed in.
export function usePreferences() {
  const signedIn = useAuthStore((state) => Boolean(state.user));
  return useQuery({
    queryKey: PREFERENCES_KEY,
    queryFn: fetchPreferences,
    enabled: signedIn,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSavePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: savePreferences,
    onSuccess: (saved) => {
      queryClient.setQueryData(PREFERENCES_KEY, saved);
    },
  });
}
