import { apiFetch } from "../api-client";
import { addQuote, compareProduct, deleteSource, listSources, submitSource, uploadSourcePhoto } from "../sourcing-api";

jest.mock("../api-client");
const mockApiFetch = apiFetch as jest.MockedFunction<typeof apiFetch>;

describe("sourcing-api", () => {
  beforeEach(() => jest.clearAllMocks());

  it("listSources sends only the filters that are set", async () => {
    mockApiFetch.mockResolvedValue({ sources: [], page: 1, pageSize: 25, total: 0, totalPages: 0 });
    await listSources({ product: "cotton", sort: "price", state: "", minQuality: 4 });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/sourcing/sources?product=cotton&sort=price&minQuality=4");
  });

  it("compareProduct returns the rows", async () => {
    mockApiFetch.mockResolvedValue({ rows: [{ offeringId: "x" }] });
    expect(await compareProduct({ product: "cotton", lat: 11.1, lng: 77.3 })).toEqual([{ offeringId: "x" }]);
    expect(mockApiFetch).toHaveBeenCalledWith("/api/sourcing/compare?product=cotton&lat=11.1&lng=77.3");
  });

  it("addQuote posts the price and returns the refreshed supplier", async () => {
    mockApiFetch.mockResolvedValue({ source: { id: "s" } });
    const source = await addQuote("off-1", { pricePaise: 11850, quotedOn: "2026-12-07" });
    expect(source).toEqual({ id: "s" });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/sourcing/offerings/off-1/quotes", {
      method: "POST",
      body: { pricePaise: 11850, quotedOn: "2026-12-07" },
    });
  });

  it("deleteSource asks to delete", async () => {
    mockApiFetch.mockResolvedValue(undefined);
    await deleteSource("s-1");
    expect(mockApiFetch).toHaveBeenCalledWith("/api/sourcing/sources/s-1", { method: "DELETE" });
  });

  it("uploadSourcePhoto sends the picture with what it shows, where and when", async () => {
    mockApiFetch.mockResolvedValue({ source: { id: "s" } });
    await uploadSourcePhoto("s-1", { uri: "file:///photo.jpg", mimeType: "image/jpeg", fileName: "photo.jpg" }, {
      kind: "product",
      offeringId: "off-1",
      latitude: 11.1085,
      longitude: 77.3411,
      capturedAt: "2026-12-08T05:00:00.000Z",
    });
    const [path, options] = mockApiFetch.mock.calls[0] as [string, { method: string; body: FormData }];
    expect(path).toBe("/api/sourcing/sources/s-1/media");
    expect(options.method).toBe("POST");
    expect(options.body).toBeInstanceOf(FormData);
    expect(options.body.get("kind")).toBe("product");
    expect(options.body.get("offeringId")).toBe("off-1");
    expect(options.body.get("latitude")).toBe("11.1085");
    expect(options.body.get("capturedAt")).toBe("2026-12-08T05:00:00.000Z");
  });

  it("submitSource hands the supplier over for review", async () => {
    mockApiFetch.mockResolvedValue({ source: { id: "s", status: "pending_review" } });
    expect(await submitSource("s-1")).toEqual({ id: "s", status: "pending_review" });
    expect(mockApiFetch).toHaveBeenCalledWith("/api/sourcing/sources/s-1/submit", { method: "POST" });
  });
});
