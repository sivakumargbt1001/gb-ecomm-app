import { appUpdateState } from "@geekbase-labs/shared-types";

import { isUpdateOfferSnoozed, parseBuildNumber, playUpdateUrls, snoozeUpdateOffer, UPDATE_SNOOZE_MS } from "../app-update";

function memoryStore() {
  const values = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => values.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

describe("app update", () => {
  it("reads the installed build number, and nothing else", () => {
    expect(parseBuildNumber("42")).toBe(42);
    expect(parseBuildNumber("1.0.0")).toBeNull();
    expect(parseBuildNumber(null)).toBeNull();
  });

  it("offers the update to an older build, and requires it below the minimum only when forced", () => {
    const off = { latestAppBuild: 42, minAppBuild: 30, forceAppUpdate: false };
    expect(appUpdateState(41, { ...off, minAppBuild: null })).toBe("available");
    expect(appUpdateState(20, off)).toBe("available");
    expect(appUpdateState(20, { ...off, forceAppUpdate: true })).toBe("required");
    expect(appUpdateState(42, off)).toBe("current");
  });

  it("hides the offer for a day after Later, but not for a newer release", async () => {
    const store = memoryStore();
    const now = 1_000_000;
    await snoozeUpdateOffer(store, 42, now);
    expect(await isUpdateOfferSnoozed(store, 42, now + 60_000)).toBe(true);
    expect(await isUpdateOfferSnoozed(store, 42, now + UPDATE_SNOOZE_MS + 1)).toBe(false);
    expect(await isUpdateOfferSnoozed(store, 43, now + 60_000)).toBe(false);
  });

  it("opens the app's Play page", () => {
    expect(playUpdateUrls("com.pimkart.app")).toEqual({
      app: "market://details?id=com.pimkart.app",
      web: "https://play.google.com/store/apps/details?id=com.pimkart.app",
    });
  });
});
