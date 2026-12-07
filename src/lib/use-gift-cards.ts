import {
  GIFT_CARDS_PER_ORDER_MAX,
  type GiftCard,
  type GiftCardPreview,
  type GiftCardSelection,
} from "@geekbase-labs/shared-types";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useAuthStore } from "./auth-store";
import { getMyGiftCardTransactions, listMyGiftCards, previewGiftCards } from "./gift-card-api";
import {
  amountsAfterGiftCards,
  checkoutGiftCards,
  parseCodeDraft,
  selectionsFor,
  usableCards,
} from "./gift-cards";

export const MY_GIFT_CARDS_KEY = ["gift-cards", "mine"] as const;

const TOO_MANY_ERROR = `You can use at most ${GIFT_CARDS_PER_ORDER_MAX} gift cards on one order`;

export function useMyGiftCards() {
  const signedIn = useAuthStore((s) => s.user !== null);
  const query = useQuery({
    queryKey: MY_GIFT_CARDS_KEY,
    queryFn: listMyGiftCards,
    enabled: signedIn,
    // A failed read must not retry its way through checkout.
    retry: false,
  });
  return { cards: query.data ?? [], isLoading: query.isLoading, error: query.error };
}

export function useGiftCardTransactions(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ["gift-cards", "transactions", id],
    queryFn: () => getMyGiftCardTransactions(id),
    enabled,
  });
}

export type GiftCardCheckoutState = {
  signedIn: boolean;
  cards: GiftCard[];
  checkedIds: string[];
  toggle: (id: string) => void;
  codes: string[];
  addCode: (raw: string) => string | null;
  removeCode: (code: string) => void;
  preview: GiftCardPreview | null;
  pricing: boolean;
  error: string | null;
  // What checkout should send: nothing while pricing, or when a chosen card was
  // refused, so a card the shopper cannot use never blocks the order.
  selections: GiftCardSelection[] | undefined;
  giftCardInPaise: number;
  toPayInPaise: number;
};

// Lives in the review step rather than the checkout screen: the amount payable
// is worked out there, after coupon, points and delivery, and the cards are
// priced against it.
export function useGiftCardCheckout(payableInPaise: number): GiftCardCheckoutState {
  const { cards: mine } = useMyGiftCards();
  const signedIn = useAuthStore((s) => s.user !== null);
  const cards = usableCards(mine);
  const [ticked, setTicked] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);

  const checkedIds = ticked.filter((id) => cards.some((card) => card.id === id));
  const chosen = selectionsFor({ linkedIds: checkedIds, codes });
  const priceable = signedIn && payableInPaise > 0 && chosen.length > 0;

  // Keyed by the amount as well as the cards, so a preview priced for an
  // earlier total is never shown against a new one.
  const priced = useQuery({
    queryKey: ["gift-cards", "preview", JSON.stringify(chosen), payableInPaise],
    queryFn: () => previewGiftCards({ giftCards: chosen, payableInPaise }),
    enabled: priceable,
    retry: false,
  });

  const preview = priceable && priced.data ? priced.data : null;
  const { giftCardInPaise, toPayInPaise } = amountsAfterGiftCards(preview, payableInPaise);

  return {
    signedIn,
    cards,
    checkedIds,
    toggle: (id) =>
      setTicked((current) =>
        current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
      ),
    codes,
    addCode: (raw) => {
      const draft = parseCodeDraft(raw);
      if (!draft.ok) return draft.error;
      if (codes.includes(draft.code)) return null;
      if (checkedIds.length + codes.length >= GIFT_CARDS_PER_ORDER_MAX) return TOO_MANY_ERROR;
      setCodes((current) => [...current, draft.code]);
      return null;
    },
    removeCode: (code) => setCodes((current) => current.filter((x) => x !== code)),
    preview,
    pricing: priceable && priced.isPending,
    error: priceable && priced.isError ? priced.error.message : null,
    selections: checkoutGiftCards(preview, chosen),
    giftCardInPaise,
    toPayInPaise,
  };
}
