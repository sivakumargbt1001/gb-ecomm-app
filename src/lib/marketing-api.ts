import type { MarketingPreference } from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

// The shopper's consent to offer and sale notifications. Order updates are not
// covered by it and always arrive.
export async function getMarketingPreference(): Promise<MarketingPreference> {
  const data = await apiFetch<{ preference: MarketingPreference }>("/api/campaigns/preferences");
  return data.preference;
}

export async function setMarketingPreference(offersPush: boolean): Promise<MarketingPreference> {
  const data = await apiFetch<{ preference: MarketingPreference }>("/api/campaigns/preferences", {
    method: "PUT",
    body: { offersPush },
  });
  return data.preference;
}
