import { deliveryDateLabel, slowestDispatchDelay } from "../delivery-date";

describe("slowestDispatchDelay", () => {
  it("is 0 for an empty bag and for products with no delay", () => {
    expect(slowestDispatchDelay([])).toBe(0);
    expect(slowestDispatchDelay([{}, { dispatchDelayDays: 0 }])).toBe(0);
  });

  it("is the longest delay in the bag", () => {
    expect(slowestDispatchDelay([{ dispatchDelayDays: 2 }, {}, { dispatchDelayDays: 5 }])).toBe(5);
  });

  it("pushes a 7-day delivery to 9 days when the start is 2 days out", () => {
    const now = new Date(2026, 8, 10, 12);
    const days = 7 + slowestDispatchDelay([{ dispatchDelayDays: 2 }]);
    expect(deliveryDateLabel(days, now)).toBe(deliveryDateLabel(9, now));
  });
});
