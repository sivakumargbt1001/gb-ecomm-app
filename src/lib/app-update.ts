import type { KeyValueStore } from "./rate-prompt";

/**
 * The "Update now" prompt (see components/app-update-prompt.tsx).
 *
 * The admin enters the newest Play build number, and optionally a minimum one,
 * in the website's settings. An app on an older build offers the update; one
 * below the minimum asks for it before going on. Build numbers rather than
 * version names, because EAS raises the build number on every release while
 * the version name in app.json stays the same.
 *
 * "Later" hides the offer for SNOOZE_MS, or until a newer build is announced.
 */

const DAY = 24 * 60 * 60 * 1000;
export const UPDATE_SNOOZE_MS = DAY;

export const UPDATE_KEYS = {
  // "<latest build>:<time>" of the last "Later".
  snoozed: "pimkart.update.snoozed",
} as const;

// The installed build number, or null when there is none to compare (web,
// Expo Go, a development build without one).
export function parseBuildNumber(nativeBuildVersion: string | null | undefined): number | null {
  if (!nativeBuildVersion || !/^\d+$/.test(nativeBuildVersion)) return null;
  const build = Number(nativeBuildVersion);
  return Number.isSafeInteger(build) && build > 0 ? build : null;
}

export async function isUpdateOfferSnoozed(store: KeyValueStore, latestBuild: number, now: number): Promise<boolean> {
  const saved = (await store.getItemAsync(UPDATE_KEYS.snoozed)) ?? "";
  const [build, at] = saved.split(":").map(Number);
  return build === latestBuild && Number.isFinite(at) && now - (at as number) < UPDATE_SNOOZE_MS;
}

export function snoozeUpdateOffer(store: KeyValueStore, latestBuild: number, now: number): Promise<void> {
  return store.setItemAsync(UPDATE_KEYS.snoozed, `${latestBuild}:${now}`);
}

// Opens straight on the app's Play page, where the Update button is.
export function playUpdateUrls(packageName: string): { app: string; web: string } {
  return {
    app: `market://details?id=${packageName}`,
    web: `https://play.google.com/store/apps/details?id=${packageName}`,
  };
}
