import type { ProductOptionField, ProductVariant } from "@geekbase-labs/shared-types";

import { quickAddBlock } from "../quick-add";

function variant(id: string, stock: number): ProductVariant {
  return { id, stock } as unknown as ProductVariant;
}
const field = { id: "f1", label: "Name to engrave", required: true } as unknown as ProductOptionField;

describe("quick add", () => {
  it("adds straight away when a size is in stock and nothing needs typing", () => {
    const m = variant("m", 3);
    expect(quickAddBlock({ variants: [m, variant("l", 0)] }, m, [])).toBeNull();
    expect(quickAddBlock({ variants: [] }, undefined, [])).toBeNull();
  });

  it("is sold out when every SKU is out of stock", () => {
    const m = variant("m", 0);
    expect(quickAddBlock({ variants: [m] }, m, [])).toBe("sold-out");
  });

  it("blocks a picked size that is out of stock", () => {
    const l = variant("l", 0);
    expect(quickAddBlock({ variants: [variant("m", 2), l] }, l, [])).toBe("variant-sold-out");
  });

  it("sends a product with typed or uploaded details to its own screen", () => {
    const m = variant("m", 3);
    expect(quickAddBlock({ variants: [m] }, m, [field])).toBe("needs-details");
  });
});
