import type { User } from "@geekbase-labs/shared-types";

import {
  addressBody,
  canUseSourcingFor,
  categoriesBody,
  detailsBody,
  mapsUrl,
  newSourceBody,
  notesBody,
  offeringBody,
  rupeesToPaise,
  telUrl,
  whatsappUrl,
  type AddressDraft,
  type DetailsDraft,
} from "../sourcing";

const user = (overrides: Partial<User> = {}): User => ({
  id: "8c1f0a3e-4b6d-4a11-9f2c-7d5e8a9b0c11",
  name: null,
  email: "a@gb.local",
  phone: null,
  emailVerified: true,
  phoneVerified: false,
  hasPassword: true,
  dateOfBirth: null,
  anniversaryDate: null,
  fitProfile: null,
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

const details: DetailsDraft = {
  name: " Sri Murugan Traders ",
  ownerName: "Murugan",
  phone: "9876543210",
  whatsapp: "9876543211",
  community: "no",
  whatsappCommunity: "",
};
const address: AddressDraft = {
  address: "12 Market Road",
  city: "Tiruppur",
  state: "Tamil Nadu",
  pincode: "641601",
  latitude: "11.1085",
  longitude: "77.3411",
};
const refused = (pattern: RegExp) => ({ ok: false, error: expect.stringMatching(pattern) });

describe("detailsBody", () => {
  it("trims, and clears the community when there is none", () => {
    expect(detailsBody(details)).toEqual({
      ok: true,
      value: {
        name: "Sri Murugan Traders",
        ownerName: "Murugan",
        phone: "9876543210",
        whatsapp: "9876543211",
        hasWhatsappCommunity: false,
        whatsappCommunity: null,
      },
    });
  });

  it("needs a WhatsApp number and an answer about the community, and says which is missing", () => {
    expect(detailsBody({ ...details, whatsapp: "" })).toEqual(refused(/WhatsApp number/));
    expect(detailsBody({ ...details, phone: "12" })).toEqual(refused(/phone number/));
    expect(detailsBody({ ...details, community: "" })).toEqual(refused(/Not available/));
    expect(detailsBody({ ...details, community: "yes" })).toEqual(refused(/community link or name/));
    expect(detailsBody({ ...details, community: "yes", whatsappCommunity: "Murugan group" })).toEqual({
      ok: true,
      value: expect.objectContaining({ hasWhatsappCommunity: true, whatsappCommunity: "Murugan group" }),
    });
  });
});

describe("addressBody", () => {
  it("turns coordinates into numbers, and clears emptied ones", () => {
    expect(addressBody(address)).toEqual({ ok: true, value: expect.objectContaining({ latitude: 11.1085, longitude: 77.3411 }) });
    expect(addressBody({ ...address, latitude: "", longitude: "" })).toEqual({
      ok: true,
      value: expect.objectContaining({ latitude: null, longitude: null }),
    });
  });

  it("refuses half a location, a bad one and a short pincode", () => {
    expect(addressBody({ ...address, longitude: "" })).toEqual(refused(/both latitude and longitude/));
    expect(addressBody({ ...address, latitude: "north" })).toEqual(refused(/location/));
    expect(addressBody({ ...address, pincode: "64" })).toEqual(refused(/pincode/));
  });
});

describe("newSourceBody", () => {
  it("joins the first two steps and leaves out what is empty", () => {
    const result = newSourceBody(details, { ...address, latitude: "", longitude: "" });
    expect(result).toEqual({ ok: true, value: expect.objectContaining({ name: "Sri Murugan Traders", city: "Tiruppur", hasWhatsappCommunity: false }) });
    if (result.ok) {
      expect("latitude" in result.value).toBe(false);
      expect("whatsappCommunity" in result.value).toBe(false);
    }
  });

  it("stops at the first step with a problem", () => {
    expect(newSourceBody({ ...details, name: " " }, { ...address, pincode: "1" })).toEqual(refused(/supplier name/));
    expect(newSourceBody(details, { ...address, pincode: "1" })).toEqual(refused(/pincode/));
  });
});

describe("categoriesBody and notesBody", () => {
  it("sends several categories and fabrics", () => {
    expect(categoriesBody({ categories: ["gift_items", "mens_wear"], fabrics: ["linen", "cotton"], otherFabrics: " " })).toEqual({
      ok: true,
      value: { categories: ["mens_wear", "gift_items"], fabrics: ["cotton", "linen"], otherFabrics: null },
    });
  });

  it("clears emptied notes and checks the GST number", () => {
    const notes = { notes: "", gstin: "", paymentModes: [], labelling: "" as const };
    expect(notesBody(notes)).toEqual({ ok: true, value: { notes: null, gstin: null, paymentModes: [], labelling: null } });
    expect(notesBody({ ...notes, gstin: "33ABC" })).toEqual(refused(/GSTIN/));
    expect(notesBody({ ...notes, notes: "Wants advance", gstin: "33ABCDE1234F1Z5", paymentModes: ["gst_bill", "cash"], labelling: "own_label" })).toEqual({
      ok: true,
      value: { notes: "Wants advance", gstin: "33ABCDE1234F1Z5", paymentModes: ["cash", "gst_bill"], labelling: "own_label" },
    });
  });
});

describe("offeringBody", () => {
  const offering = { productName: "Formal shirt", productType: "mens_shirts" as const, specification: "", unit: "piece", moq: "", qualityRating: "4" };

  it("files the product under its type and keeps the optional fields out when empty", () => {
    expect(offeringBody(offering)).toEqual({
      ok: true,
      value: { productName: "Formal shirt", productType: "mens_shirts", category: "Men's Wear: Shirts", unit: "piece", qualityRating: 4 },
    });
  });

  it("reads a minimum order and refuses a missing product or type", () => {
    expect(offeringBody({ ...offering, moq: "100" })).toEqual({ ok: true, value: expect.objectContaining({ moq: 100 }) });
    expect(offeringBody({ ...offering, productName: " " }).ok).toBe(false);
    expect(offeringBody({ ...offering, productType: "" })).toEqual(refused(/type of product/));
  });
});
