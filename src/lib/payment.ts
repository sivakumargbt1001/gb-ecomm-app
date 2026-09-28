import type { RazorpayHandle } from "@geekbase-labs/shared-types";

export type RazorpayOpenOptions = {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  prefill?: { email?: string; contact?: string };
  theme?: { color?: string };
};

type RazorpayOpen = (options: RazorpayOpenOptions) => Promise<unknown>;

export type PaymentOutcome = { paid: true } | { paid: false; message: string };

// Loaded on first use, not at import: the native module only exists in a
// development or store build, and importing it eagerly would break Expo Go
// and the tests for everything that merely imports this file.
function nativeOpen(options: RazorpayOpenOptions): Promise<unknown> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const RazorpayCheckout = require("react-native-razorpay").default as {
    open: RazorpayOpen;
  };
  return RazorpayCheckout.open(options);
}

// Razorpay's error is `{ code, description }`, where the description is
// sometimes a JSON string holding the real reason.
function failureMessage(error: unknown): string {
  const description =
    error && typeof error === "object" && "description" in error
      ? String((error as { description: unknown }).description)
      : "";
  try {
    const parsed = JSON.parse(description) as { error?: { description?: string } };
    if (parsed.error?.description) return parsed.error.description;
  } catch {
    // Plain text, used as-is below.
  }
  return description && !/cancel/i.test(description)
    ? description
    : "Payment was cancelled. You can pay any time from your orders.";
}

// Opens Razorpay's payment sheet for an order. A success here only means
// Razorpay took the payment; the order turns paid when the webhook lands.
export async function payWithRazorpay(
  razorpay: RazorpayHandle,
  details: { siteName: string; email?: string | null; phone?: string | null },
  open: RazorpayOpen = nativeOpen,
): Promise<PaymentOutcome> {
  try {
    await open({
      key: razorpay.keyId,
      amount: razorpay.amountInPaise,
      currency: razorpay.currency,
      order_id: razorpay.orderId,
      name: details.siteName,
      prefill: {
        ...(details.email ? { email: details.email } : {}),
        ...(details.phone ? { contact: details.phone } : {}),
      },
    });
    return { paid: true };
  } catch (error) {
    return { paid: false, message: failureMessage(error) };
  }
}
