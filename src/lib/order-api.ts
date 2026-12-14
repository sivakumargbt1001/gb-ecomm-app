import type { Cart, Order, OrderPayment } from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

export async function listOrders(): Promise<Order[]> {
  const data = await apiFetch<{ orders: Order[] }>("/api/orders");
  return data.orders;
}

export async function getOrder(id: string): Promise<Order> {
  const data = await apiFetch<{ order: Order }>(
    `/api/orders/${encodeURIComponent(id)}`,
  );
  return data.order;
}

// The Razorpay order to pay an order the shopper didn't finish paying for.
export async function payOrder(id: string): Promise<OrderPayment> {
  return apiFetch<OrderPayment>(`/api/orders/${encodeURIComponent(id)}/pay`, {
    method: "POST",
  });
}

// Rebuilds a cart from a past order's line items, custom option values
// included — the backend snapshots them onto the order at checkout.
// `skipped` counts the lines that could not be added (no longer sold, size
// gone, sold out); an older backend leaves it out, which reads as none.
export async function reorder(id: string): Promise<{ cart: Cart; skipped: number }> {
  const data = await apiFetch<{ cart: Cart; skipped?: number }>(
    `/api/orders/${encodeURIComponent(id)}/reorder`,
    { method: "POST" },
  );
  return { cart: data.cart, skipped: data.skipped ?? 0 };
}
