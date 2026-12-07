import type {
  ApplyGiftCardsInput,
  GiftCard,
  GiftCardPreview,
  GiftCardTransaction,
} from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

// Gift cards belong to a signed-in shopper, so these ride the auth token the
// api client already carries — no guest identity is involved.
export async function listMyGiftCards(): Promise<GiftCard[]> {
  const data = await apiFetch<{ cards: GiftCard[] }>("/api/gift-cards/me");
  return data.cards;
}

export async function getMyGiftCardTransactions(id: string): Promise<GiftCardTransaction[]> {
  const data = await apiFetch<{ transactions: GiftCardTransaction[] }>(
    `/api/gift-cards/me/${encodeURIComponent(id)}/transactions`,
  );
  return data.transactions;
}

// Prices the named cards against what checkout says is left to pay. Nothing is
// spent; checkout prices again.
export async function previewGiftCards(input: ApplyGiftCardsInput): Promise<GiftCardPreview> {
  const data = await apiFetch<{ preview: GiftCardPreview }>("/api/gift-cards/apply", {
    method: "POST",
    body: input,
  });
  return data.preview;
}
