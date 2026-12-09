import type { User } from "@geekbase-labs/shared-types";

import {
  canUseSourcingFor,
  mapsUrl,
  offeringBody,
  rupeesToPaise,
  sourceBody,
  telUrl,
  whatsappUrl,
  type SourceDraft,
} from "../sourcing";

const user = (overrides: Partial<User> = {}): User => ({
  id: "8c1f0a3e-4b6d-4a11-9f2c-7d5e8a9b0c11",
  name: null,
  email: "a@gb.local",
  phone: null,
  emailVerified: true,
  phoneVerified: false,
  hasPassword: true,
  role: "customer",
  extraRoles: [],
  createdAt: "2026-12-01T00:00:00.000Z",
  ...overrides,
});

describe("canUseSourcingFor", () => {
  it("lets a super admin or a source admin in, whether primary or extra", () => {
    expect(canUseSourcingFor(user({ role: "super_admin" }))).toBe(true);
    expect(canUseSourcingFor(user({ role: "source_admin" }))).toBe(true);
    expect(canUseSourcingFor(user({ role: "support", extraRoles: ["source_admin"] }))).toBe(true);
  });

  it("keeps a plain admin, a shopper and a signed-out visitor out", () => {
    expect(canUseSourcingFor(user({ role: "admin" }))).toBe(false);
    expect(canUseSourcingFor(user())).toBe(false);
    expect(canUseSourcingFor(null)).toBe(false);
  });

  it("copes with an older payload that has no extraRoles", () => {
    const old = { ...user({ role: "source_admin" }) } as Partial<User>;
    delete old.extraRoles;
    expect(canUseSourcingFor(old as User)).toBe(true);
  });
});

describe("rupeesToPaise", () => {
  it("reads rupees with up to two decimals as whole paise", () => {
    expect(rupeesToPaise("118.50")).toBe(11850);
    expect(rupeesToPaise("120")).toBe(12000);
    expect(rupeesToPaise(" 0.10 ")).toBe(10);
    expect(rupeesToPaise("1,250.5")).toBe(125050);
  });

  it("refuses zero, negatives, junk and extra decimals", () => {
    for (const bad of ["", "0", "-5", "abc", "1.234", "1.2.3"]) expect(rupeesToPaise(bad)).toBeNull();
  });
});

describe("links", () => {
  it("builds a call link without spaces", () => {
    expect(telUrl("98765 43210")).toBe("tel:9876543210");
  });

  it("builds a WhatsApp link, adding the India code to a ten-digit number", () => {
    expect(whatsappUrl("98765 43210")).toBe("https://wa.me/919876543210");
    expect(whatsappUrl("+91 98765 43210")).toBe("https://wa.me/919876543210");
  });

  it("opens maps at the coordinates, or at the address without them", () => {
    expect(mapsUrl(11.1, 77.3, "x")).toBe("https://www.google.com/maps/search/?api=1&query=11.1%2C77.3");
    expect(mapsUrl(null, null, "12 Road, Erode")).toBe("https://www.google.com/maps/search/?api=1&query=12%20Road%2C%20Erode");
  });
});

const draft: SourceDraft = {
  name: " Sri Murugan Traders ",
  ownerName: "Murugan",
  phone: "9876543210",
  whatsapp: "",
  address: "12 Market Road",
  city: "Tiruppur",
  state: "Tamil Nadu",
  pincode: "641601",
  latitude: "11.1085",
  longitude: "77.3411",
  notes: "",
  paymentModes: [],
  gstin: "",
  labelling: "",
};

describe("sourceBody", () => {
  it("trims, turns coordinates into numbers and leaves out empty optionals", () => {
    const result = sourceBody(draft);
    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({ name: "Sri Murugan Traders", latitude: 11.1085, longitude: 77.3411 }),
    });
    if (result.ok) {
      expect("whatsapp" in result.value).toBe(false);
      expect("notes" in result.value).toBe(false);
    }
  });

  it("allows no coordinates, but not half of them", () => {
    expect(sourceBody({ ...draft, latitude: "", longitude: "" }).ok).toBe(true);
    expect(sourceBody({ ...draft, longitude: "" }).ok).toBe(false);
  });

  it("explains what is wrong in words", () => {
    const result = sourceBody({ ...draft, phone: "12" });
    expect(result).toEqual({ ok: false, error: expect.stringMatching(/phone/i) });
    expect(sourceBody({ ...draft, pincode: "64" })).toEqual({ ok: false, error: expect.stringMatching(/pincode/i) });
    expect(sourceBody({ ...draft, gstin: "33ABC" })).toEqual({ ok: false, error: expect.stringMatching(/GSTIN/) });
  });

  it("carries payment modes, GSTIN and labelling, and leaves them out when empty", () => {
    const result = sourceBody({ ...draft, paymentModes: ["gst_bill", "cash"], gstin: "33ABCDE1234F1Z5", labelling: "own_label" });
    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({ paymentModes: ["cash", "gst_bill"], gstin: "33ABCDE1234F1Z5", labelling: "own_label" }),
    });
    const bare = sourceBody(draft);
    if (bare.ok) {
      expect("gstin" in bare.value).toBe(false);
      expect("labelling" in bare.value).toBe(false);
    }
  });
});

describe("offeringBody", () => {
  const offering = { productName: "Cotton fabric", category: "Textiles", specification: "", unit: "metre", moq: "", qualityRating: "4" };

  it("builds the body and keeps the optional fields out when empty", () => {
    const result = offeringBody(offering);
    expect(result).toEqual({ ok: true, value: { productName: "Cotton fabric", category: "Textiles", unit: "metre", qualityRating: 4 } });
  });

  it("reads a minimum order and refuses a missing product", () => {
    expect(offeringBody({ ...offering, moq: "100" })).toEqual({ ok: true, value: expect.objectContaining({ moq: 100 }) });
    expect(offeringBody({ ...offering, productName: " " }).ok).toBe(false);
  });
});
