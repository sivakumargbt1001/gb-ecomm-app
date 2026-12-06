import type { Preferences } from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

export function fetchPreferences(): Promise<Preferences> {
  return apiFetch<Preferences>("/api/preferences");
}

export function savePreferences(interestCategoryIds: string[]): Promise<Preferences> {
  return apiFetch<Preferences>("/api/preferences", {
    method: "PUT",
    body: { interestCategoryIds },
  });
}
