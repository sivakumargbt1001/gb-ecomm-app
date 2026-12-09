import type { User } from "@geekbase-labs/shared-types";
import { create } from "zustand";

import { confirmContactChange } from "./account-api";

// A phone sign-in refused because the number is saved but unverified. The code
// just entered still works: it verifies the number once the same person has
// signed in to that account by email. Memory only, as the code is a secret.
interface PendingPhoneState {
  pending: { phone: string; code: string } | null;
  setPending: (pending: { phone: string; code: string } | null) => void;
}

export const usePendingPhone = create<PendingPhoneState>((set) => ({
  pending: null,
  setPending: (pending) => set({ pending }),
}));

// Run right after an email sign-in, once the new token is in use. `unproven`
// says a number was waiting and still is not verified, so the profile is where
// to finish.
export async function settlePendingPhone(user: User): Promise<{ user: User; unproven: boolean }> {
  const { pending, setPending } = usePendingPhone.getState();
  if (!pending) return { user, unproven: false };
  setPending(null);
  // They signed in to some other account; this number is not theirs to verify.
  if (user.phone !== pending.phone) return { user, unproven: true };
  if (user.phoneVerified) return { user, unproven: false };
  try {
    return { user: await confirmContactChange({ kind: "phone", ...pending }), unproven: false };
  } catch {
    return { user, unproven: true };
  }
}
