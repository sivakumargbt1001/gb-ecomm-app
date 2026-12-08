import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import type { PushPermissionStatus, PushTokenDeps } from "./push-registration";

// Android 13+ reports a permission it has never asked for as "denied" with
// canAskAgain still true; only a refusal it will not ask again is a real no.
function toStatus(response: Notifications.NotificationPermissionsStatus): PushPermissionStatus {
  if (response.status === "granted") return "granted";
  if (response.status === "undetermined" || response.canAskAgain) return "undetermined";
  return "denied";
}

// EAS injects this at build time; a bare `expo start` has no project id and the
// token call throws, which resolvePushToken treats as "no push here".
function projectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId
  );
}

export function expoPushTokenDeps(): PushTokenDeps {
  return {
    isPhysicalDevice: Device.isDevice,
    os: Platform.OS,
    getPermissions: async () =>
      toStatus(await Notifications.getPermissionsAsync()),
    requestPermissions: async () =>
      toStatus(await Notifications.requestPermissionsAsync()),
    getToken: async () =>
      (await Notifications.getExpoPushTokenAsync({ projectId: projectId() }))
        .data,
  };
}

// Without this an arriving push is silent while the app is open, which reads as
// a delivery failure when verifying an order status change.
export function configureForegroundNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// Android shows nothing at all without a channel to file the push under.
export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Orders and offers",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}
