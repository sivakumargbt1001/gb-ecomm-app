/**
 * When to ask for a Google Play rating (see components/rate-prompt.tsx).
 *
 * Shown on app open once the app has been on this phone for MIN_AGE_MS. "Not
 * now" asks again after SNOOZE_MS; after Submit it never asks again. All
 * state is per phone.
 *
 * Testing: EXPO_PUBLIC_RATE_PROMPT_TEST=1 drops the wait to 0 and the snooze
 * to one minute. To see it again after Submit, clear the app's data.
 */

const TEST = process.env.EXPO_PUBLIC_RATE_PROMPT_TEST === "1";
const DAY = 24 * 60 * 60 * 1000;

export const RATE_MIN_AGE_MS = TEST ? 0 : 3 * DAY;
export const RATE_SNOOZE_MS = TEST ? 60 * 1000 : 2 * DAY;

export const RATE_KEYS = {
  firstSeen: "pimkart.rate.firstSeen",
  nextAt: "pimkart.rate.nextAt",
  done: "pimkart.rate.done",
} as const;

// Screens it never covers: buying, and signing in. Route groups such as
// (auth) do not appear in the pathname.
const QUIET_PREFIXES = [
  "/checkout",
  "/login",
  "/signup",
  "/otp-verify",
  "/forgot-password",
  "/reset-password",
];

export function isQuietPath(pathname: string): boolean {
  return QUIET_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export type KeyValueStore = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
};

export async function isRatePromptDue(store: KeyValueStore, now: number): Promise<boolean> {
  if ((await store.getItemAsync(RATE_KEYS.done)) === "1") return false;
  let firstSeen = Number(await store.getItemAsync(RATE_KEYS.firstSeen));
  if (!firstSeen) {
    firstSeen = now;
    await store.setItemAsync(RATE_KEYS.firstSeen, String(now));
  }
  if (now - firstSeen < RATE_MIN_AGE_MS) return false;
  const nextAt = Number(await store.getItemAsync(RATE_KEYS.nextAt)) || 0;
  return now >= nextAt;
}

export function snoozeRatePrompt(store: KeyValueStore, now: number): Promise<void> {
  return store.setItemAsync(RATE_KEYS.nextAt, String(now + RATE_SNOOZE_MS));
}

export function markRatePromptDone(store: KeyValueStore): Promise<void> {
  return store.setItemAsync(RATE_KEYS.done, "1");
}

export function playListingUrls(packageName: string): { app: string; web: string } {
  return {
    app: `market://details?id=${packageName}&showAllReviews=true`,
    web: `https://play.google.com/store/apps/details?id=${packageName}&showAllReviews=true`,
  };
}

export const RATING_LABELS: Record<number, string> = {
  1: "Hated it",
  2: "Disliked it",
  3: "It's OK",
  4: "Liked it",
  5: "Loved it",
};
