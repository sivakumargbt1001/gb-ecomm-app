import { useEffect } from "react";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";

import { useAuthStore } from "./auth-store";
import {
  configureForegroundNotifications,
  ensureAndroidChannel,
  expoPushTokenDeps,
} from "./expo-push-deps";
import { useCatalogFilterStore } from "./catalog-filter-store";
import { orderRouteForPushUrl } from "./push-navigation";
import { siteLinkTarget } from "./site-links";
import { hasOffersConsent } from "./push-consent";
import { registerDeviceForPush, registerGuestDeviceForPush, withoutAsking } from "./push-registration";
import { usePushStore } from "./push-store";

// Registration follows the session. Signed in, the phone is filed under the
// account, for order updates and (if they agreed) offers. Signed out, it is
// filed as a guest's only if they said yes to sale alerts on this phone.
// Neither ever shows Android's prompt: the "Don't miss a sale" card asks first.
export function usePushRegistration(): void {
  const status = useAuthStore((state) => state.status);
  const registeredToken = usePushStore((state) => state.token);

  useEffect(() => {
    if (status === "loading") return;

    async function register() {
      configureForegroundNotifications();
      await ensureAndroidChannel();
      const deps = withoutAsking(expoPushTokenDeps());
      if (status === "authenticated") {
        if (!registeredToken) await registerDeviceForPush(deps);
        return;
      }
      if (await hasOffersConsent(SecureStore)) await registerGuestDeviceForPush(deps);
    }

    void register().catch(() => {});
  }, [status, registeredToken]);

  useEffect(() => {
    function open(response: Notifications.NotificationResponse | null) {
      const url = response?.notification.request.content.data?.url;
      const route = orderRouteForPushUrl(url);
      if (route) {
        router.push(route as never);
        return;
      }
      // An offer campaign links a page on the website: a product, a category
      // listing or a search. Open the app's own screen for it when there is one.
      const target = siteLinkTarget(typeof url === "string" ? url : null);
      if (!target) return;
      if (target.kind === "category") {
        useCatalogFilterStore.getState().setCategorySlug(target.slug);
        router.navigate("/(tabs)");
        return;
      }
      router.push(target.href as never);
    }

    // A tap that launched the app from cold has already been delivered by the
    // time a listener could attach, so the last response is read once too.
    void Notifications.getLastNotificationResponseAsync().then(open);

    const subscription =
      Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
}
