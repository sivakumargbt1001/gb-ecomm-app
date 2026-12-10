import { QueryClient } from "@tanstack/react-query";

import { mergeGuestCart } from "../cart-api";
import { mergeGuestCartAndRefresh } from "../use-cart";

jest.mock("../cart-api");
const mockMerge = mergeGuestCart as jest.MockedFunction<typeof mergeGuestCart>;

// The cart can be read between sign-in and the merge finishing, which leaves
// an empty bag on screen unless it is read again.
describe("mergeGuestCartAndRefresh", () => {
  let queryClient: QueryClient;
  beforeEach(() => {
    mockMerge.mockReset();
    queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    queryClient.setQueryData(["cart"], { id: "c1", items: [] });
  });

  it("re-reads the bag only once the merge has finished", async () => {
    let finish: (cart: Awaited<ReturnType<typeof mergeGuestCart>>) => void = () => {};
    mockMerge.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const merged = mergeGuestCartAndRefresh(queryClient);
    expect(queryClient.getQueryState(["cart"])?.isInvalidated).toBe(false);
    finish({
      id: "c1",
      contactEmail: null,
      contactPhone: null,
      whatsappOptIn: false,
      items: [],
      subtotalInPaise: 0,
    });
    await merged;
    expect(queryClient.getQueryState(["cart"])?.isInvalidated).toBe(true);
  });

  it("does not stop the sign-in when the merge fails", async () => {
    mockMerge.mockRejectedValue(new Error("offline"));
    await expect(mergeGuestCartAndRefresh(queryClient)).resolves.toBeUndefined();
  });
});
