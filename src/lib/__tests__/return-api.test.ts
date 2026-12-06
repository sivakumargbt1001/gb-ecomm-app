import { apiFetch } from "../api-client";
import { createReturn, listMyReturns } from "../return-api";

jest.mock("../api-client");

const mockApiFetch = apiFetch as jest.MockedFunction<typeof apiFetch>;

const ROW = { id: "ret-1", orderId: "o-1", status: "requested" };

describe("return-api", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("listMyReturns unwraps the shopper's requests", async () => {
    mockApiFetch.mockResolvedValue({ returns: [ROW] });

    const rows = await listMyReturns();

    expect(mockApiFetch).toHaveBeenCalledWith("/api/returns");
    expect(rows).toEqual([ROW]);
  });

  it("createReturn posts the request and unwraps the stored one", async () => {
    mockApiFetch.mockResolvedValue({ return: ROW });
    const input = {
      orderId: "11111111-1111-4111-8111-111111111111",
      items: [{ orderItemId: "33333333-3333-4333-8333-333333333333", quantity: 1 }],
      reason: "damaged" as const,
      note: "",
    };

    const row = await createReturn(input);

    expect(mockApiFetch).toHaveBeenCalledWith("/api/returns", { method: "POST", body: input });
    expect(row).toEqual(ROW);
  });

  it("createReturn surfaces the server's refusal, such as a closed window", async () => {
    mockApiFetch.mockRejectedValue(new Error("The 7-day return window for this order has closed."));

    await expect(
      createReturn({ orderId: "o", items: [], reason: "damaged", note: "" } as never),
    ).rejects.toThrow("7-day");
  });
});
