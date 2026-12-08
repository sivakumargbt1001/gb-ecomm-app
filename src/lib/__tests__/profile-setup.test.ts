import type { User } from "@geekbase-labs/shared-types";

import { needsProfileSetup, routeAfterLogin } from "../profile-setup";

function shopper(overrides: Partial<User> = {}): User {
  return {
    id: "u1",
    role: "customer",
    name: "Asha",
    email: "asha@example.com",
    phone: null,
    emailVerified: true,
    phoneVerified: false,
    ...overrides,
  } as User;
}

describe("profile setup with the phone code switch", () => {
  it("wants a proven phone while the code is required", () => {
    const user = shopper({ phone: "+919876543210" });
    expect(needsProfileSetup(user)).toBe(true);
    expect(routeAfterLogin(user)).toBe("/(auth)/complete-profile");
    expect(needsProfileSetup({ ...user, phoneVerified: true })).toBe(false);
  });

  it("takes a saved, unverified phone while the code is switched off", () => {
    const user = shopper({ phone: "+919876543210" });
    expect(needsProfileSetup(user, false)).toBe(false);
    expect(routeAfterLogin(user, false)).toBe("/(tabs)");
  });

  it("still wants a number, a name and an email with the code off", () => {
    expect(needsProfileSetup(shopper(), false)).toBe(true);
    expect(needsProfileSetup(shopper({ phone: "+919876543210", name: " " }), false)).toBe(true);
    expect(needsProfileSetup(shopper({ phone: "+919876543210", email: null }), false)).toBe(true);
  });

  it("never holds staff back", () => {
    expect(needsProfileSetup(shopper({ role: "admin" }))).toBe(false);
  });
});
