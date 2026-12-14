import { apiFetch } from "../api-client";
import { filePart } from "../file-part";
import { createReturn, getReturnSizes, listMyReturns, uploadReturnVideo } from "../return-api";

jest.mock("../api-client");
jest.mock("../file-part", () => ({
  filePart: jest.fn((uri: string, name: string, type: string) => ({ uri, name, type })),
}));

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

  it("uploadReturnVideo sends the video with its order and returns the key", async () => {
    mockApiFetch.mockResolvedValue({ videoKey: "returns/u/v.mp4" });

    const key = await uploadReturnVideo("o-1", { uri: "file:///clip.mp4", name: "clip.mp4", mimeType: "video/mp4" });

    expect(key).toBe("returns/u/v.mp4");
    const [path, init] = mockApiFetch.mock.calls[0]!;
    expect(path).toBe("/api/returns/video");
    expect(init?.method).toBe("POST");
    const form = init?.body as FormData;
    expect(form.get("orderId")).toBe("o-1");
    expect(form.has("file")).toBe(true);
    expect(filePart).toHaveBeenCalledWith("file:///clip.mp4", "clip.mp4", "video/mp4");
  });

  it("getReturnSizes asks for the sizes of an order's lines", async () => {
    const sizes = { items: [{ orderItemId: "i-1", sizes: [{ variantId: "v-2", name: "L", inStock: true }] }] };
    mockApiFetch.mockResolvedValue(sizes);

    expect(await getReturnSizes("o-1")).toEqual(sizes);
    expect(mockApiFetch).toHaveBeenCalledWith("/api/returns/orders/o-1/sizes");
  });
});
