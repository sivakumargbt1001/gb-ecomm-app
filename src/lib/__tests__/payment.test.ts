import { payWithRazorpay, type RazorpayOpenOptions } from "../payment";

const HANDLE = {
  orderId: "order_rzp_1",
  amountInPaise: 49000,
  currency: "INR" as const,
  keyId: "rzp_test_key",
};

describe("payWithRazorpay", () => {
  it("opens Razorpay on the order's own handle and reports a payment", async () => {
    const open = jest.fn<Promise<unknown>, [RazorpayOpenOptions]>().mockResolvedValue({
      razorpay_payment_id: "pay_1",
    });

    const outcome = await payWithRazorpay(
      HANDLE,
      { siteName: "Pimkart", email: "a@example.com", phone: "+919876543210" },
      open,
    );

    expect(outcome).toEqual({ paid: true });
    expect(open).toHaveBeenCalledWith({
      key: "rzp_test_key",
      amount: 49000,
      currency: "INR",
      order_id: "order_rzp_1",
      name: "Pimkart",
      prefill: { email: "a@example.com", contact: "+919876543210" },
    });
  });

  it("leaves out contact details the shopper never gave", async () => {
    const open = jest.fn<Promise<unknown>, [RazorpayOpenOptions]>().mockResolvedValue({});

    await payWithRazorpay(HANDLE, { siteName: "Pimkart", email: null, phone: null }, open);

    expect(open.mock.calls[0]?.[0].prefill).toEqual({});
  });

  it("calls a closed sheet a cancellation the shopper can come back to", async () => {
    const open = jest
      .fn<Promise<unknown>, [RazorpayOpenOptions]>()
      .mockRejectedValue({ code: 0, description: "Payment Cancelled" });

    const outcome = await payWithRazorpay(HANDLE, { siteName: "Pimkart" }, open);

    expect(outcome).toEqual({
      paid: false,
      message: "Payment was cancelled. You can pay any time from your orders.",
    });
  });

  it("passes on Razorpay's own reason when a payment fails", async () => {
    const open = jest.fn<Promise<unknown>, [RazorpayOpenOptions]>().mockRejectedValue({
      code: 2,
      description: JSON.stringify({ error: { description: "Your card was declined" } }),
    });

    const outcome = await payWithRazorpay(HANDLE, { siteName: "Pimkart" }, open);

    expect(outcome).toEqual({ paid: false, message: "Your card was declined" });
  });
});
