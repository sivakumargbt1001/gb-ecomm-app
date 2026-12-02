import {
  isQuietPath,
  isRatePromptDue,
  markRatePromptDone,
  playListingUrls,
  RATE_KEYS,
  RATE_MIN_AGE_MS,
  RATE_SNOOZE_MS,
  snoozeRatePrompt,
  type KeyValueStore,
} from "../rate-prompt";

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItemAsync: (key) => Promise.resolve(data[key] ?? null),
    setItemAsync: (key, value) => {
      data[key] = value;
      return Promise.resolve();
    },
  };
}

const T0 = 1_800_000_000_000;

describe("isRatePromptDue", () => {
  it("records the first open and waits out the minimum age", async () => {
    const store = memoryStore();
    expect(await isRatePromptDue(store, T0)).toBe(false);
    expect(store.data[RATE_KEYS.firstSeen]).toBe(String(T0));

    expect(await isRatePromptDue(store, T0 + RATE_MIN_AGE_MS - 1)).toBe(false);
    expect(await isRatePromptDue(store, T0 + RATE_MIN_AGE_MS)).toBe(true);
  });

  it("asks again only after the snooze when the shopper says not now", async () => {
    const store = memoryStore({ [RATE_KEYS.firstSeen]: String(T0) });
    const asked = T0 + RATE_MIN_AGE_MS;
    await snoozeRatePrompt(store, asked);

    expect(await isRatePromptDue(store, asked + RATE_SNOOZE_MS - 1)).toBe(false);
    expect(await isRatePromptDue(store, asked + RATE_SNOOZE_MS)).toBe(true);
  });

  it("never asks again after submit", async () => {
    const store = memoryStore({ [RATE_KEYS.firstSeen]: String(T0) });
    await markRatePromptDone(store);
    expect(await isRatePromptDue(store, T0 + 365 * RATE_MIN_AGE_MS)).toBe(false);
  });
});

describe("isQuietPath", () => {
  it("stays off checkout and the sign-in screens", () => {
    expect(isQuietPath("/checkout")).toBe(true);
    expect(isQuietPath("/checkout/confirmation")).toBe(true);
    expect(isQuietPath("/login")).toBe(true);
    expect(isQuietPath("/otp-verify")).toBe(true);
  });

  it("allows browsing screens", () => {
    expect(isQuietPath("/")).toBe(false);
    expect(isQuietPath("/product/some-shirt")).toBe(false);
    expect(isQuietPath("/loginx")).toBe(false);
  });
});

describe("playListingUrls", () => {
  it("points at the app's Play listing, app first then web", () => {
    const urls = playListingUrls("com.geekbaselab.gbecommapp");
    expect(urls.app).toBe("market://details?id=com.geekbaselab.gbecommapp&showAllReviews=true");
    expect(urls.web).toBe(
      "https://play.google.com/store/apps/details?id=com.geekbaselab.gbecommapp&showAllReviews=true",
    );
  });
});
