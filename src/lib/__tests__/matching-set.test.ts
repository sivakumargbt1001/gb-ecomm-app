import {
  buyableVariants,
  matchPrice,
  matchingButtonLabel,
  matchingTotal,
  openingChoices,
} from "../matching-set";

const variant = (id: string, stock: number, priceInPaise: number) => ({
  id,
  productId: "p",
  name: id,
  sku: `SKU-${id}`,
  color: null,
  size: null,
  stock,
  priceInPaise,
  mrpInPaise: null,
  sortOrder: 0,
});

const earrings = { id: "earrings", priceInPaise: 50000, variants: [] };
const bangles = {
  id: "bangles",
  priceInPaise: 80000,
  variants: [variant("small", 0, 70000), variant("medium", 3, 80000), variant("large", 2, 90000)],
};

describe("matching set", () => {
  it("offers only in-stock options", () => {
    expect(buyableVariants(bangles as never).map((v) => v.id)).toEqual(["medium", "large"]);
  });

  it("opens each item on its first in-stock option", () => {
    expect(openingChoices([earrings, bangles] as never)).toEqual({ bangles: "medium" });
  });

  it("prices an item by its picked option, else by the product", () => {
    expect(matchPrice(bangles as never, "large")).toBe(90000);
    expect(matchPrice(earrings as never, undefined)).toBe(50000);
  });

  it("totals only the ticked items", () => {
    const total = matchingTotal(
      [earrings, bangles] as never,
      new Set(["bangles"]),
      { bangles: "large" },
    );
    expect(total).toBe(90000);
  });

  it("labels the button by how many are ticked", () => {
    expect(matchingButtonLabel(0, "₹0.00", false)).toBe("Tick items to add");
    expect(matchingButtonLabel(1, "₹500.00", false)).toBe("Add 1 item to bag · ₹500.00");
    expect(matchingButtonLabel(2, "₹1,400.00", false)).toBe("Add 2 items to bag · ₹1,400.00");
    expect(matchingButtonLabel(2, "₹1,400.00", true)).toBe("Adding...");
  });
});
