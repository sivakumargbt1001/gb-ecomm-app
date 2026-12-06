import { pushRecentProduct, RECENTLY_VIEWED_MAX, type RecentProduct } from "../recently-viewed";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));

const p = (id: string): RecentProduct => ({
  id,
  slug: `slug-${id}`,
  name: `Product ${id}`,
  image: null,
  priceInPaise: 100,
  mrpInPaise: null,
});

describe("pushRecentProduct", () => {
  it("puts the newest first", () => {
    expect(pushRecentProduct([p("a"), p("b")], p("c")).map((x) => x.id)).toEqual(["c", "a", "b"]);
  });

  it("moves a product seen again to the front instead of listing it twice", () => {
    expect(pushRecentProduct([p("a"), p("b"), p("c")], p("b")).map((x) => x.id)).toEqual(["b", "a", "c"]);
  });

  it("keeps only the most recent few", () => {
    let list: RecentProduct[] = [];
    for (let i = 0; i < RECENTLY_VIEWED_MAX + 4; i += 1) list = pushRecentProduct(list, p(String(i)));
    expect(list).toHaveLength(RECENTLY_VIEWED_MAX);
    expect(list[0]!.id).toBe(String(RECENTLY_VIEWED_MAX + 3));
  });

  it("does not change the list it was given", () => {
    const before = [p("a")];
    pushRecentProduct(before, p("b"));
    expect(before.map((x) => x.id)).toEqual(["a"]);
  });
});
