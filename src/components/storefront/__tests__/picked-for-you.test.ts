import type { Product } from "@geekbase-labs/shared-types";

import { interleave } from "../picked-for-you";

const p = (id: string) => ({ id }) as Product;

describe("interleave", () => {
  it("alternates between the picked categories", () => {
    const out = interleave([[p("a1"), p("a2")], [p("b1"), p("b2")]], 10);
    expect(out.map((x) => x.id)).toEqual(["a1", "b1", "a2", "b2"]);
  });

  it("drops duplicates and stops at the limit", () => {
    const out = interleave([[p("a"), p("b")], [p("a"), p("c")]], 3);
    expect(out.map((x) => x.id)).toEqual(["a", "b", "c"]);
  });

  it("copes with an empty or uneven list", () => {
    expect(interleave([], 5)).toEqual([]);
    expect(interleave([[], [p("x")]], 5).map((x) => x.id)).toEqual(["x"]);
  });
});
