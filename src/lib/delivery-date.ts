// The delay a bag of products adds to the courier's days: the longest one,
// since the order cannot be promised before its slowest item can start.
export function slowestDispatchDelay(
  items: readonly { dispatchDelayDays?: number }[],
): number {
  return items.reduce((longest, item) => Math.max(longest, item.dispatchDelayDays ?? 0), 0);
}

// "Sat, 19 Sep" for a delivery estimate that many days out.
export function deliveryDateLabel(daysFromNow: number, now = new Date()): string {
  const date = new Date(now);
  date.setDate(date.getDate() + daysFromNow);
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
