import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";

import { useAuthStore } from "./auth-store";
import { expoPushTokenDeps } from "./expo-push-deps";
import { getMarketingPreference, setMarketingPreference } from "./marketing-api";
import { rememberOffersConsent } from "./push-consent";
import { registerDeviceForPush } from "./push-registration";
import { usePushStore } from "./push-store";

const KEY = ["marketing-preference"] as const;

export function useOffersPreference() {
  const queryClient = useQueryClient();
  const signedIn = useAuthStore((state) => state.status === "authenticated");

  const query = useQuery({ queryKey: KEY, queryFn: getMarketingPreference, enabled: signedIn });

  const update = useMutation({
    mutationFn: async (offersPush: boolean) => {
      const preference = await setMarketingPreference(offersPush);
      // This phone follows the latest answer given on it, so a "no" here also
      // keeps it from signing up for offers as a guest after logging out.
      await rememberOffersConsent(SecureStore, offersPush).catch(() => {});
      // Saying yes is pointless without a registered device; this asks for
      // notification permission if it was never asked.
      if (offersPush && !usePushStore.getState().token) {
        await registerDeviceForPush(expoPushTokenDeps());
      }
      return preference;
    },
    onSuccess: (preference) => queryClient.setQueryData(KEY, preference),
  });

  return {
    preference: query.data ?? null,
    isLoading: query.isLoading,
    update,
    // Null when permission was refused: the switch is on, but the phone will
    // not show anything until notifications are allowed in system settings.
    hasDevice: usePushStore((state) => Boolean(state.token)),
  };
}
