import { apiFetch } from "../api-client";
import { cancelOrder, getOrder, listOrders, payOrder, reorder } from "../order-api";

jest.mock("../api-client");

const mockApiFetch = apiFetch as jest.MockedFunction<typeof apiFetch>;

const ORDER_ID = "11111111-1111-4111-8111-111111111111";

const MOCK_ORDER = {
  id: ORDER_ID,
  status: "paid",
  totalInPaise: 90000,
  items: [],
};

const MOCK_CART = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  contactEmail: null,
  contactPhone: null,
  whatsappOptIn: false,
  items: [],
  subtotalInPaise: 0,
};

describe("order-api", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("listOrders unwraps the orders array", async () => {
    mockApiFetch.mockResolvedValue({ orders: [MOCK_ORDER] });

    const orders = await listOrders();

    expect(mockApiFetch).toHaveBeenCalledWith("/api/orders");
    expect(orders).toEqual([MOCK_ORDER]);
  });

  it("getOrder requests a single order by id", async () => {
    mockApiFetch.mockResolvedValue({ order: MOCK_ORDER });

    const order = await getOrder(ORDER_ID);

    expect(mockApiFetch).toHaveBeenCalledWith(`/api/orders/${ORDER_ID}`);
    expect(order).toEqual(MOCK_ORDER);
  });

  it("getOrder encodes the id into the path", async () => {
    mockApiFetch.mockResolvedValue({ order: MOCK_ORDER });

    await getOrder("weird id/../x");

    expect(mockApiFetch).toHaveBeenCalledWith(
      `/api/orders/${encodeURIComponent("weird id/../x")}`,
    );
  });

  it("reorder POSTs and returns the rebuilt cart", async () => {
    mockApiFetch.mockResolvedValue({ cart: MOCK_CART });

    const cart = await reorder(ORDER_ID);

    expect(mockApiFetch).toHaveBeenCalledWith(
      `/api/orders/${ORDER_ID}/reorder`,
      { method: "POST" },
    );
    expect(cart).toEqual(MOCK_CART);
  });

  it("payOrder POSTs for the order's Razorpay handle", async () => {
    const handle = {
      razorpay: { orderId: "order_rzp_1", amountInPaise: 90000, currency: "INR", keyId: "rzp_test" },
    };
    mockApiFetch.mockResolvedValue(handle);

    const result = await payOrder(ORDER_ID);

    expect(mockApiFetch).toHaveBeenCalledWith(`/api/orders/${ORDER_ID}/pay`, { method: "POST" });
    expect(result).toEqual(handle);
  });

  it("cancelOrder posts to the order's cancel route and unwraps the order", async () => {
    mockApiFetch.mockResolvedValue({ order: { ...MOCK_ORDER, status: "cancelled" } });

    const order = await cancelOrder(ORDER_ID);

    expect(mockApiFetch).toHaveBeenCalledWith(`/api/orders/${ORDER_ID}/cancel`, { method: "POST" });
    expect(order.status).toBe("cancelled");
  });

  it("cancelOrder surfaces the server's refusal", async () => {
    mockApiFetch.mockRejectedValue(new Error("This order can no longer be cancelled."));

    await expect(cancelOrder(ORDER_ID)).rejects.toThrow("no longer be cancelled");
  });

  it("propagates API failures instead of swallowing them", async () => {
    mockApiFetch.mockRejectedValue(new Error("API request failed: 404 Not Found"));

    await expect(getOrder(ORDER_ID)).rejects.toThrow("404");
  });
});
