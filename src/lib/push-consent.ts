import type { KeyValueStore } from "./rate-prompt";
import type { PushPermissionStatus } from "./push-registration";

/**
 * When to show "Don't miss a sale" (see components/notification-ask.tsx), the
 * app's own card before Android's notification prompt. Android shows its
 * prompt only a couple of times ever, so it is asked for only after the
 * shopper has said yes on the card.
 *
 * Shown on launch while the phone has never answered Android's prompt. "Not
 * now" asks again after SNOOZE_MS. A yes is remembered: it is the consent a
 * guest's phone is registered for offers under.
 */

const DAY = 24 * 60 * 60 * 1000;
export const NOTIFICATION_ASK_SNOOZE_MS = 3 * DAY;

export const PUSH_CONSENT_KEYS = {
  askNextAt: "pimkart.push.askNextAt",
  offers: "pimkart.push.offers",
} as const;

export async function isNotificationAskDue(
  store: KeyValueStore,
  permission: PushPermissionStatus,
  now: number,
): Promise<boolean> {
  if (permission !== "undetermined") return false;
  const nextAt = Number(await store.getItemAsync(PUSH_CONSENT_KEYS.askNextAt)) || 0;
  return now >= nextAt;
}

export function snoozeNotificationAsk(store: KeyValueStore, now: number): Promise<void> {
  return store.setItemAsync(PUSH_CONSENT_KEYS.askNextAt, String(now + NOTIFICATION_ASK_SNOOZE_MS));
}

export function rememberOffersConsent(store: KeyValueStore, yes: boolean): Promise<void> {
  return store.setItemAsync(PUSH_CONSENT_KEYS.offers, yes ? "1" : "0");
}

export async function hasOffersConsent(store: KeyValueStore): Promise<boolean> {
  return (await store.getItemAsync(PUSH_CONSENT_KEYS.offers)) === "1";
}
