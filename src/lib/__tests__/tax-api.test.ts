import { apiFetch } from "../api-client";
import { listOrderInvoices } from "../tax-api";

jest.mock("../api-client");

const mockApiFetch = apiFetch as jest.MockedFunction<typeof apiFetch>;

describe("tax-api", () => {
  beforeEach(() => jest.clearAllMocks());

  it("reads the shopper's invoices for one order", async () => {
    const invoice = { id: "inv-1", number: "ELVN/2627/00001" };
    mockApiFetch.mockResolvedValue({ invoices: [invoice] });

    const invoices = await listOrderInvoices("order/1");

    expect(mockApiFetch).toHaveBeenCalledWith("/api/tax/orders/order%2F1/invoices");
    expect(invoices).toEqual([invoice]);
  });
});
