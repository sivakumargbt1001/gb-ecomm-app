import {
  CreateSourceOfferingSchema,
  CreateSourceSchema,
  canUseSourcing,
  effectiveRoles,
  type CreateSourceInput,
  type CreateSourceOfferingInput,
  type SourceLabelling,
  type SourcePaymentMode,
  type SourceStatus,
  type User,
} from "@geekbase-labs/shared-types";

// A source admin is either the account's main role or one of its extras, and an
// older payload may not list extras at all.
export function canUseSourcingFor(user: User | null): boolean {
  if (!user) return false;
  return canUseSourcing(effectiveRoles(user.role, user.extraRoles ?? []));
}

// "118.50" -> 11850. Prices are held in whole paise; anything that is not a
// positive amount with at most two decimals is refused rather than rounded.
export function rupeesToPaise(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const paise = Math.round(Number(cleaned) * 100);
  return paise > 0 ? paise : null;
}

export const telUrl = (phone: string) => `tel:${phone.replace(/\s+/g, "")}`;

export function whatsappUrl(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
}

export function mapsUrl(latitude: number | null, longitude: number | null, fallback: string): string {
  const target = latitude !== null && longitude !== null ? `${latitude},${longitude}` : fallback;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(target)}`;
}

export type SourceDraft = {
  name: string;
  ownerName: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: string;
  longitude: string;
  notes: string;
  paymentModes: SourcePaymentMode[];
  gstin: string;
  labelling: SourceLabelling | "";
};

export const STATUS_LABEL: Record<SourceStatus, string> = {
  lead: "Draft",
  pending_review: "Waiting for review",
  verified: "Verified",
  rejected: "Rejected",
};

export type Built<T> = { ok: true; value: T } | { ok: false; error: string };

const FIELD_NAMES: Record<string, string> = {
  name: "supplier name",
  ownerName: "owner",
  phone: "phone number",
  whatsapp: "WhatsApp number",
  address: "address",
  city: "city",
  state: "state",
  pincode: "pincode",
  latitude: "location",
  longitude: "location",
  gstin: "GSTIN",
  productName: "product",
  category: "category",
  unit: "unit",
  moq: "minimum order",
  qualityRating: "quality",
};

function describeProblem(issue: { path: PropertyKey[]; message: string } | undefined): string {
  if (!issue) return "Check the details and try again.";
  const field = FIELD_NAMES[String(issue.path[0] ?? "")];
  if (issue.message === "Enter a valid phone number") return "Enter a valid phone number (10 to 13 digits).";
  if (issue.message === "Enter a 6-digit pincode") return "Enter a 6-digit pincode.";
  if (issue.message.startsWith("Latitude and longitude")) return "Give both latitude and longitude, or neither.";
  if (issue.message.startsWith("Enter a valid 15-character GSTIN")) return `${issue.message}.`;
  return field ? `Check the ${field}.` : "Check the details and try again.";
}

export function sourceBody(draft: SourceDraft): Built<CreateSourceInput> {
  const latitude = draft.latitude.trim();
  const longitude = draft.longitude.trim();
  const parsed = CreateSourceSchema.safeParse({
    name: draft.name.trim(),
    ownerName: draft.ownerName.trim(),
    phone: draft.phone.trim(),
    address: draft.address.trim(),
    city: draft.city.trim(),
    state: draft.state,
    pincode: draft.pincode.trim(),
    ...(draft.whatsapp.trim() ? { whatsapp: draft.whatsapp.trim() } : {}),
    ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {}),
    paymentModes: draft.paymentModes,
    ...(draft.gstin.trim() ? { gstin: draft.gstin.trim() } : {}),
    ...(draft.labelling ? { labelling: draft.labelling } : {}),
    ...(latitude ? { latitude: Number(latitude) } : {}),
    ...(longitude ? { longitude: Number(longitude) } : {}),
  });
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: describeProblem(parsed.error.issues[0]) };
}

export type OfferingDraft = {
  productName: string;
  category: string;
  specification: string;
  unit: string;
  moq: string;
  qualityRating: string;
};

export function offeringBody(draft: OfferingDraft): Built<CreateSourceOfferingInput> {
  const parsed = CreateSourceOfferingSchema.safeParse({
    productName: draft.productName.trim(),
    category: draft.category.trim(),
    unit: draft.unit.trim(),
    qualityRating: Number(draft.qualityRating),
    ...(draft.specification.trim() ? { specification: draft.specification.trim() } : {}),
    ...(draft.moq.trim() ? { moq: Number(draft.moq) } : {}),
  });
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: describeProblem(parsed.error.issues[0]) };
}
