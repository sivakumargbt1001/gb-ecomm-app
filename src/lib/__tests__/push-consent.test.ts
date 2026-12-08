import {
  hasOffersConsent,
  isNotificationAskDue,
  NOTIFICATION_ASK_SNOOZE_MS,
  rememberOffersConsent,
  snoozeNotificationAsk,
} from "../push-consent";

function memoryStore() {
  const values = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => values.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => {
      values.set(key, value);
    },
  };
}

describe("notification ask", () => {
  it("asks only a phone that has never answered Android's prompt", async () => {
    const store = memoryStore();
    expect(await isNotificationAskDue(store, "undetermined", 0)).toBe(true);
    expect(await isNotificationAskDue(store, "granted", 0)).toBe(false);
    expect(await isNotificationAskDue(store, "denied", 0)).toBe(false);
  });

  it("asks again some days after Not now", async () => {
    const store = memoryStore();
    await snoozeNotificationAsk(store, 1000);
    expect(await isNotificationAskDue(store, "undetermined", 1000 + 60_000)).toBe(false);
    expect(await isNotificationAskDue(store, "undetermined", 1000 + NOTIFICATION_ASK_SNOOZE_MS)).toBe(true);
  });

  it("remembers the shopper's yes to offers", async () => {
    const store = memoryStore();
    expect(await hasOffersConsent(store)).toBe(false);
    await rememberOffersConsent(store, true);
    expect(await hasOffersConsent(store)).toBe(true);
    await rememberOffersConsent(store, false);
    expect(await hasOffersConsent(store)).toBe(false);
  });
});
