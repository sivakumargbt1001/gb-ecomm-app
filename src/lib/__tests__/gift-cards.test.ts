import type { GiftCard, GiftCardPreview } from "@geekbase-labs/shared-types";

import {
  amountsAfterGiftCards,
  checkoutGiftCards,
  giftCardStatusLabel,
  giftCardTransactionLabel,
  issuerLine,
  orderPaidByGiftCard,
  parseCodeDraft,
  payButtonLabel,
  selectionsFor,
  signedRupees,
  usableCards,
} from "../gift-cards";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function card(overrides: Partial<GiftCard> = {}): GiftCard {
  return {
    id: A,
    codeLast4: "PQRS",
    initialInPaise: 50_000,
    balanceInPaise: 50_000,
    currency: "INR",
    holderPhone: "+919876543210",
    holderName: "Asha",
    source: "admin",
    partnerId: null,
    sourceRef: null,
    issuerName: null,
    status: "active",
    expiresAt: "2027-06-01T00:00:00.000Z",
    createdAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

function preview(amountInPaise: number, payableInPaise: number): GiftCardPreview {
  return {
    cards: [{ giftCardId: A, codeLast4: "PQRS", amountInPaise, balanceAfterInPaise: 0 }],
    totalInPaise: amountInPaise,
    remainingToPayInPaise: payableInPaise - amountInPaise,
  };
}

describe("parseCodeDraft", () => {
  it("accepts the code however it was typed and returns the normalised form", () => {
    expect(parseCodeDraft("abcd-efgh jkmn-pqrs")).toEqual({ ok: true, code: "ABCDEFGHJKMNPQRS" });
  });

  it("refuses a code of the wrong length or with look-alike characters", () => {
    for (const raw of ["", "ABCD", "ABCDEFGHJKMNPQR0"]) {
      expect(parseCodeDraft(raw)).toEqual({
        ok: false,
        error: "Enter the 16-character code from your gift card",
      });
    }
  });
});

describe("selectionsFor", () => {
  it("names a linked card by id and a typed one by code", () => {
    expect(selectionsFor({ linkedIds: [A], codes: ["ABCDEFGHJKMNPQRS"] })).toEqual([
      { giftCardId: A },
      { code: "ABCDEFGHJKMNPQRS" },
    ]);
  });

  it("counts a card named twice once", () => {
    expect(selectionsFor({ linkedIds: [A, A], codes: ["ABCDEFGHJKMNPQRS", "ABCDEFGHJKMNPQRS"] })).toHaveLength(2);
  });

  it("stops at the five cards an order takes", () => {
    const codes = ["ABCDEFGHJKMNPQRS", "BCDEFGHJKMNPQRST", "CDEFGHJKMNPQRSTV"];
    const ids = [A, B, "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "dddddddd-dddd-4ddd-8ddd-dddddddddddd"];

    expect(selectionsFor({ linkedIds: ids, codes })).toHaveLength(5);
  });
});

describe("usableCards", () => {
  it("keeps only cards that can pay now, soonest expiry first", () => {
    const later = card({ id: B, expiresAt: "2027-09-01T00:00:00.000Z" });
    const sooner = card({ id: A, expiresAt: "2027-03-01T00:00:00.000Z" });
    const spent = card({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", status: "exhausted", balanceInPaise: 0 });
    const expired = card({ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", status: "expired" });
    const voided = card({ id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", status: "voided" });

    expect(usableCards([later, spent, expired, voided, sooner]).map((c) => c.id)).toEqual([A, B]);
  });
});

describe("amountsAfterGiftCards", () => {
  it("takes the cards off what is payable", () => {
    expect(amountsAfterGiftCards(preview(40_000, 100_000), 100_000)).toEqual({
      giftCardInPaise: 40_000,
      toPayInPaise: 60_000,
    });
  });

  it("never takes more than is payable, so a stale preview cannot make a negative total", () => {
    expect(amountsAfterGiftCards(preview(40_000, 100_000), 25_000)).toEqual({
      giftCardInPaise: 25_000,
      toPayInPaise: 0,
    });
  });

  it("takes nothing when there is no preview", () => {
    expect(amountsAfterGiftCards(null, 100_000)).toEqual({ giftCardInPaise: 0, toPayInPaise: 100_000 });
  });
});

describe("checkoutGiftCards", () => {
  it("sends nothing until the cards have been priced", () => {
    expect(checkoutGiftCards(null, [{ giftCardId: A }])).toBeUndefined();
  });

  it("sends nothing when no card is chosen", () => {
    expect(checkoutGiftCards(preview(40_000, 100_000), [])).toBeUndefined();
  });

  it("sends the chosen cards once they are priced", () => {
    expect(checkoutGiftCards(preview(40_000, 100_000), [{ giftCardId: A }])).toEqual([{ giftCardId: A }]);
  });
});

describe("payButtonLabel", () => {
  it("shows the amount still to pay", () => {
    expect(payButtonLabel(60_000)).toBe("Pay ₹600.00");
  });

  it("says Place order when the cards cover everything and nothing is charged", () => {
    expect(payButtonLabel(0)).toBe("Place order");
  });
});

describe("orderPaidByGiftCard", () => {
  it("splits an order into the card's share and what was charged", () => {
    expect(orderPaidByGiftCard({ totalInPaise: 100_000, giftCardInPaise: 40_000 })).toEqual({
      giftCardInPaise: 40_000,
      chargedInPaise: 60_000,
    });
  });

  it("returns null for an order no card paid towards, so the line is not drawn", () => {
    expect(orderPaidByGiftCard({ totalInPaise: 100_000, giftCardInPaise: 0 })).toBeNull();
  });
});

describe("labels", () => {
  it("names every card status for a shopper", () => {
    expect(giftCardStatusLabel("active")).toBe("Active");
    expect(giftCardStatusLabel("exhausted")).toBe("Used up");
    expect(giftCardStatusLabel("expired")).toBe("Expired");
    expect(giftCardStatusLabel("voided")).toBe("Voided");
  });

  it("explains every kind of history row, including why money came back", () => {
    expect(giftCardTransactionLabel("issue")).toBe("Added to your card");
    expect(giftCardTransactionLabel("redeem")).toBe("Used on an order");
    expect(giftCardTransactionLabel("release")).toBe("Returned: the order was not placed");
    expect(giftCardTransactionLabel("refund")).toBe("Returned: the order was cancelled");
    expect(giftCardTransactionLabel("void")).toBe("Removed by PimKart");
    expect(giftCardTransactionLabel("expire")).toBe("Expired");
  });

  it("signs an amount with a true minus", () => {
    expect(signedRupees(40_000)).toBe("+₹400.00");
    expect(signedRupees(-40_000)).toBe("−₹400.00");
  });
});

describe("issuerLine", () => {
  it("says who a partner's card is from, in the words a shopper reads", () => {
    expect(issuerLine("Acme Learning")).toBe("From Acme Learning");
  });

  it("says nothing for the store's own cards, so no screen draws an empty 'From'", () => {
    expect(issuerLine(null)).toBeNull();
  });

  it("says nothing for a name that is only spaces", () => {
    expect(issuerLine("   ")).toBeNull();
  });
});
