import type { GiftCard, GiftCardPreview, GiftCardTransaction } from "@geekbase-labs/shared-types";

import { apiFetch } from "../api-client";
import { getMyGiftCardTransactions, listMyGiftCards, previewGiftCards } from "../gift-card-api";

jest.mock("../api-client");

const mockApiFetch = apiFetch as jest.MockedFunction<typeof apiFetch>;

const CARD_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const CARD: GiftCard = {
  id: CARD_ID,
  codeLast4: "PQRS",
  initialInPaise: 50_000,
  balanceInPaise: 40_000,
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
};

const PREVIEW: GiftCardPreview = {
  cards: [{ giftCardId: CARD_ID, codeLast4: "PQRS", amountInPaise: 40_000, balanceAfterInPaise: 0 }],
  totalInPaise: 40_000,
  remainingToPayInPaise: 60_000,
};

describe("gift-card-api", () => {
  beforeEach(() => jest.clearAllMocks());

  it("listMyGiftCards reads the signed-in shopper's linked cards", async () => {
    mockApiFetch.mockResolvedValue({ cards: [CARD] });

    await expect(listMyGiftCards()).resolves.toEqual([CARD]);
    expect(mockApiFetch).toHaveBeenCalledWith("/api/gift-cards/me");
  });

  it("getMyGiftCardTransactions reads one card's history", async () => {
    const transaction: GiftCardTransaction = {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      giftCardId: CARD_ID,
      kind: "issue",
      amountInPaise: 50_000,
      balanceAfterInPaise: 50_000,
      orderId: null,
      note: null,
      actor: "admin:1",
      createdAt: "2026-12-01T00:00:00.000Z",
    };
    mockApiFetch.mockResolvedValue({ transactions: [transaction] });

    await expect(getMyGiftCardTransactions(CARD_ID)).resolves.toEqual([transaction]);
    expect(mockApiFetch).toHaveBeenCalledWith(`/api/gift-cards/me/${CARD_ID}/transactions`);
  });

  it("previewGiftCards prices the chosen cards against what is left to pay", async () => {
    mockApiFetch.mockResolvedValue({ preview: PREVIEW });

    const preview = await previewGiftCards({
      giftCards: [{ giftCardId: CARD_ID }],
      payableInPaise: 100_000,
    });

    // The cart is not named here: the preview is priced on the amount checkout
    // shows, and checkout prices again itself.
    expect(mockApiFetch).toHaveBeenCalledWith("/api/gift-cards/apply", {
      method: "POST",
      body: { giftCards: [{ giftCardId: CARD_ID }], payableInPaise: 100_000 },
    });
    expect(preview).toEqual(PREVIEW);
  });

  it("lets the server's refusal reach the caller", async () => {
    mockApiFetch.mockRejectedValue(new Error("That gift card has expired"));

    await expect(
      previewGiftCards({ giftCards: [{ code: "ABCDEFGHJKMNPQRS" }], payableInPaise: 100_000 }),
    ).rejects.toThrow("That gift card has expired");
  });
});
