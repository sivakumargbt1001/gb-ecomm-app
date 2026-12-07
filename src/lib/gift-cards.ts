import {
  GIFT_CARDS_PER_ORDER_MAX,
  GiftCardCodeSchema,
  amountChargedInPaise,
  type GiftCard,
  type GiftCardPreview,
  type GiftCardSelection,
  type GiftCardTransaction,
} from "@geekbase-labs/shared-types";

import { formatPaise } from "./catalog-api";

// Pure, like the coupon and loyalty helpers, because this repo has no React
// renderer to test a decision inside a component.

const CODE_ERROR = "Enter the 16-character code from your gift card";

export type CodeDraft = { ok: true; code: string } | { ok: false; error: string };

export function parseCodeDraft(raw: string): CodeDraft {
  const parsed = GiftCardCodeSchema.safeParse(raw);
  return parsed.success ? { ok: true, code: parsed.data } : { ok: false, error: CODE_ERROR };
}

// Linked cards go by id and typed ones by code. A card named twice is one
// card, and an order takes no more than five.
export function selectionsFor(input: {
  linkedIds: readonly string[];
  codes: readonly string[];
}): GiftCardSelection[] {
  const ids = [...new Set(input.linkedIds)].map((giftCardId) => ({ giftCardId }));
  const codes = [...new Set(input.codes)].map((code) => ({ code }));
  return [...ids, ...codes].slice(0, GIFT_CARDS_PER_ORDER_MAX);
}

// A card that can pay now, soonest expiry first: the order checkout spends them.
export function usableCards(cards: readonly GiftCard[]): GiftCard[] {
  return cards
    .filter((card) => card.status === "active" && card.balanceInPaise > 0)
    .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
}

// Capped at what is payable: a preview priced for an earlier total must never
// push the amount to pay below zero.
export function amountsAfterGiftCards(
  preview: GiftCardPreview | null,
  payableInPaise: number,
): { giftCardInPaise: number; toPayInPaise: number } {
  const giftCardInPaise = Math.min(preview?.totalInPaise ?? 0, Math.max(0, payableInPaise));
  return { giftCardInPaise, toPayInPaise: payableInPaise - giftCardInPaise };
}

// What checkout may send. Nothing until the cards are priced, so a card the
// shopper was never shown a price for cannot take money from them.
export function checkoutGiftCards(
  preview: GiftCardPreview | null,
  selections: readonly GiftCardSelection[],
): GiftCardSelection[] | undefined {
  if (preview === null || selections.length === 0) return undefined;
  return [...selections];
}

export function payButtonLabel(toPayInPaise: number): string {
  return toPayInPaise === 0 ? "Place order" : `Pay ${formatPaise(toPayInPaise)}`;
}

// The split an order view shows, or null when no card paid towards it.
export function orderPaidByGiftCard(order: {
  totalInPaise: number;
  giftCardInPaise: number;
}): { giftCardInPaise: number; chargedInPaise: number } | null {
  if (order.giftCardInPaise <= 0) return null;
  return {
    giftCardInPaise: order.giftCardInPaise,
    chargedInPaise: amountChargedInPaise(order),
  };
}

// Who a partner's card is from, for wherever a shopper sees it. Nothing for the
// store's own cards, so no screen has to draw an empty "From".
export function issuerLine(issuerName: string | null): string | null {
  const name = issuerName?.trim();
  return name ? `From ${name}` : null;
}

const STATUS_LABELS: Record<GiftCard["status"], string> = {
  active: "Active",
  exhausted: "Used up",
  expired: "Expired",
  voided: "Voided",
};

export function giftCardStatusLabel(status: GiftCard["status"]): string {
  return STATUS_LABELS[status];
}

const TRANSACTION_LABELS: Record<GiftCardTransaction["kind"], string> = {
  issue: "Added to your card",
  redeem: "Used on an order",
  release: "Returned: the order was not placed",
  refund: "Returned: the order was cancelled",
  void: "Removed by PimKart",
  expire: "Expired",
};

export function giftCardTransactionLabel(kind: GiftCardTransaction["kind"]): string {
  return TRANSACTION_LABELS[kind];
}

export function signedRupees(paise: number): string {
  return `${paise < 0 ? "−" : "+"}${formatPaise(Math.abs(paise))}`;
}
