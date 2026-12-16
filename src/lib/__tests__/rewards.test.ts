import type { RewardsStatus, User } from "@geekbase-labs/shared-types";

import {
  missingFieldsText,
  pointRateText,
  profileChanges,
  profileDraftFrom,
  redeemProgress,
  roadmapSteps,
  rewardRows,
  showProfileBanner,
  showRewardsPanel,
  toggleChoice,
  type ProfileDraft,
} from "../rewards";

function rewards(overrides: Partial<RewardsStatus> = {}): RewardsStatus {
  return {
    balance: 10,
    pointValueInPaise: 50,
    minRedeemPoints: 100,
    welcome: { points: 10, claimed: true },
    profile: { points: 10, claimed: false, missing: ["dateOfBirth", "address"] },
    shareRewardPoints: 5,
    appOrder: { points: 0, claimed: false },
    purchaseRewardPoints: 0,
    ...overrides,
  };
}

const user: User = {
  id: "8c1f0a3e-4b6d-4a11-9f2c-7d5e8a9b0c11",
  name: "Asha",
  email: "a@gb.local",
  phone: null,
  emailVerified: true,
  phoneVerified: false,
  hasPassword: true,
  dateOfBirth: "1995-04-12",
  anniversaryDate: null,
  fitProfile: { topSize: "M", bottomSize: null, fitStyle: "slim" },
  role: "customer",
  extraRoles: [],
  createdAt: "2026-12-01T00:00:00.000Z",
};

describe("rewardRows", () => {
  it("lists the points every completed order earns, never done", () => {
    const row = rewardRows(rewards({ purchaseRewardPoints: 5 })).find((r) => r.key === "purchase");
    expect(row).toMatchObject({ title: "Every order", points: 5, done: false });
    expect(row?.detail).toMatch(/return window/);
    expect(rewardRows(rewards()).some((r) => r.key === "purchase")).toBe(false);
    const step = roadmapSteps(rewards({ purchaseRewardPoints: 5 })).find((s) => s.key === "purchase");
    expect(step?.cta).toEqual({ label: "Shop now", href: "/" });
  });

  it("lists each bonus that is on, with what the profile still needs", () => {
    const rows = rewardRows(rewards());
    expect(rows.map((row) => row.key)).toEqual(["welcome", "profile", "share"]);
    expect(rows[0]).toMatchObject({ done: true, detail: "Added to your points" });
    expect(rows[1]!.detail).toBe("Still needed: Date of birth, Delivery address");
    expect(rows[2]!.points).toBe(5);
  });

  it("leaves out a bonus switched off", () => {
    const rows = rewardRows(rewards({ welcome: { points: 0, claimed: false }, shareRewardPoints: 0 }));
    expect(rows.map((row) => row.key)).toEqual(["profile"]);
  });

  it("asks for verification when the profile is complete but unverified", () => {
    const rows = rewardRows(rewards({ profile: { points: 10, claimed: false, missing: [] } }));
    expect(rows[1]!.detail).toMatch(/Verify/);
  });
});

describe("showProfileBanner", () => {
  it("shows until the bonus is had, and never while it is off", () => {
    expect(showProfileBanner(rewards())).toBe(true);
    expect(showProfileBanner(rewards({ profile: { points: 10, claimed: true, missing: [] } }))).toBe(false);
    expect(showProfileBanner(rewards({ profile: { points: 0, claimed: false, missing: ["name"] } }))).toBe(false);
    expect(showProfileBanner(undefined)).toBe(false);
  });
});

describe("texts", () => {
  it("names the missing fields and the point rate", () => {
    expect(missingFieldsText(["phone", "address"])).toBe("Mobile number, Delivery address");
    expect(pointRateText(50)).toBe("100 points = ₹50.00 off");
  });
});

describe("profileChanges", () => {
  const saved: ProfileDraft = profileDraftFrom(user);

  it("reads the saved profile into the form", () => {
    expect(saved).toEqual({
      name: "Asha",
      dateOfBirth: "1995-04-12",
      anniversaryDate: "",
      topSize: "M",
      bottomSize: "",
      fitStyle: "slim",
    });
  });

  it("sends nothing that did not change", () => {
    expect(profileChanges(saved, saved)).toEqual({});
  });

  it("sends only the changed fields, with blanks as cleared", () => {
    expect(profileChanges({ ...saved, anniversaryDate: "2020-11-30", dateOfBirth: "" }, saved)).toEqual({
      anniversaryDate: "2020-11-30",
      dateOfBirth: null,
    });
  });

  it("sends the whole fit when any part changes, and none when all are cleared", () => {
    expect(profileChanges({ ...saved, bottomSize: "32" }, saved)).toEqual({
      fitProfile: { topSize: "M", bottomSize: "32", fitStyle: "slim" },
    });
    expect(profileChanges({ ...saved, topSize: "", fitStyle: "" }, saved)).toEqual({ fitProfile: null });
  });
});

describe("toggleChoice", () => {
  it("picks a chip, and un-picks it on a second tap", () => {
    expect(toggleChoice("", "M")).toBe("M");
    expect(toggleChoice("M", "L")).toBe("L");
    expect(toggleChoice("M", "M")).toBe("");
  });
});

describe("roadmapSteps", () => {
  it("marks claimed bonuses done and the next one to do as current", () => {
    const steps = roadmapSteps(rewards());
    expect(steps.map((s) => [s.key, s.status])).toEqual([
      ["welcome", "done"],
      ["profile", "current"],
      ["share", "upcoming"],
      ["goal", "upcoming"],
    ]);
    expect(steps[1].cta).toEqual({ label: "Complete now", href: "/account/profile" });
    expect(steps[3]).toMatchObject({ title: "Unlock ₹50.00 off", detail: "90 more points to go", points: null });
  });

  it("sends a shopper missing only an address to the address book", () => {
    const steps = roadmapSteps(rewards({ profile: { points: 10, claimed: false, missing: ["address"] } }));
    expect(steps.find((s) => s.key === "profile")?.cta?.href).toBe("/account/addresses");
  });

  it("moves on to sharing once the bonuses are had, and unlocks at the minimum", () => {
    const steps = roadmapSteps(
      rewards({ balance: 120, profile: { points: 10, claimed: true, missing: [] } }),
    );
    expect(steps.find((s) => s.key === "share")?.status).toBe("current");
    expect(steps.find((s) => s.key === "goal")).toMatchObject({
      status: "done",
      detail: "Your points are ready to use at checkout",
    });
  });
});

describe("first app order bonus", () => {
  it("is a step while it is on, and done once paid", () => {
    const open = roadmapSteps(
      rewards({ profile: { points: 10, claimed: true, missing: [] }, appOrder: { points: 15, claimed: false } }),
    );
    expect(open.map((s) => s.key)).toEqual(["welcome", "profile", "app", "share", "goal"]);
    expect(open.find((s) => s.key === "app")).toMatchObject({
      points: 15,
      status: "current",
      cta: { label: "Shop now", href: "/" },
    });

    const paid = roadmapSteps(rewards({ appOrder: { points: 15, claimed: true } }));
    expect(paid.find((s) => s.key === "app")).toMatchObject({ status: "done", cta: null });
  });

  it("is left out while it is off", () => {
    expect(rewardRows(rewards()).map((r) => r.key)).not.toContain("app");
  });
});

describe("redeemProgress", () => {
  it("measures the balance against the minimum", () => {
    expect(redeemProgress({ balance: 20, minRedeemPoints: 100 })).toEqual({ percent: 20, toGo: 80, unlocked: false });
    expect(redeemProgress({ balance: 150, minRedeemPoints: 100 })).toEqual({ percent: 100, toGo: 0, unlocked: true });
    expect(redeemProgress({ balance: 0, minRedeemPoints: 0 })).toEqual({ percent: 100, toGo: 0, unlocked: true });
  });
});

describe("showRewardsPanel", () => {
  it("shows while a bonus is on or points are held", () => {
    const off = { welcome: { points: 0, claimed: false }, profile: { points: 0, claimed: false, missing: [] }, shareRewardPoints: 0 };
    expect(showRewardsPanel(undefined)).toBe(false);
    expect(showRewardsPanel(rewards())).toBe(true);
    expect(showRewardsPanel(rewards({ ...off, balance: 0 }))).toBe(false);
    expect(showRewardsPanel(rewards({ ...off, balance: 30 }))).toBe(true);
  });
});
