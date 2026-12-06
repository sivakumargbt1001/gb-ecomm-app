import type { Order, OrderStatus } from "@geekbase-labs/shared-types";

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Order placed",
  paid: "Payment confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function orderStatusLabel(status: OrderStatus): string {
  return STATUS_LABELS[status];
}

const TRACKED_STATUSES: OrderStatus[] = [
  "pending",
  "paid",
  "shipped",
  "delivered",
];

export type TimelineState = "done" | "current" | "upcoming";

export interface TimelineStep {
  status: OrderStatus;
  label: string;
  state: TimelineState;
}

// A cancelled order left the happy path at an unrecorded point, so drawing it
// against the four normal stages would imply progress it never made.
export function orderTimeline(status: OrderStatus): TimelineStep[] {
  if (status === "cancelled") {
    return [{ status, label: orderStatusLabel(status), state: "current" }];
  }

  const reached = TRACKED_STATUSES.indexOf(status);
  return TRACKED_STATUSES.map((step, index) => ({
    status: step,
    label: orderStatusLabel(step),
    state: index < reached ? "done" : index === reached ? "current" : "upcoming",
  }));
}

export function orderItemCount(order: Order): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

export function formatOrderDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export type OrderFilter = "all" | "open" | "delivered" | "cancelled";

export const ORDER_FILTERS: { value: OrderFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: "In progress" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

// Narrow an already-loaded order list; nothing is fetched. The query matches
// the order number shown on screen or any item's name.
export function filterOrders(orders: Order[], filter: OrderFilter, query: string): Order[] {
  const q = query.trim().toLowerCase();
  return orders.filter((order) => {
    if (filter === "open" && (order.status === "delivered" || order.status === "cancelled")) {
      return false;
    }
    if (filter === "delivered" && order.status !== "delivered") return false;
    if (filter === "cancelled" && order.status !== "cancelled") return false;
    if (!q) return true;
    return (
      order.id.toLowerCase().startsWith(q.replace(/^#/, "")) ||
      order.items.some((item) => item.name.toLowerCase().includes(q))
    );
  });
}
