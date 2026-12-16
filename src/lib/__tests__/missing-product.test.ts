import { QueryClient } from "@tanstack/react-query";
import type { Category } from "@geekbase-labs/shared-types";

import { cachedCategoryIdForSlug, categoryById } from "../missing-product";

describe("missing product", () => {
  it("finds the category of a product from any cached list", () => {
    const client = new QueryClient();
    client.setQueryData(["products", "home"], {
      pages: [{ items: [{ slug: "other", categoryId: "c1" }, { slug: "gone-shirt", categoryId: "men" }] }],
    });
    expect(cachedCategoryIdForSlug(client, "gone-shirt")).toBe("men");
    expect(cachedCategoryIdForSlug(client, "never-seen")).toBeNull();
  });

  it("maps an id to its category", () => {
    const men = { id: "men", slug: "men", name: "Men" } as unknown as Category;
    expect(categoryById([men], "men")).toBe(men);
    expect(categoryById([men], null)).toBeNull();
    expect(categoryById(undefined, "men")).toBeNull();
  });
});
