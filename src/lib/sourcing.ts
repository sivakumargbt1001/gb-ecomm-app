import {
  CreateSourceOfferingSchema,
  CreateSourceSchema,
  UpdateSourceSchema,
  canUseSourcing,
  effectiveRoles,
  productTypePath,
  type CreateSourceInput,
  type CreateSourceOfferingInput,
  type SourceCategory,
  type SourceDetail,
  type SourceFabric,
  type SourceLabelling,
  type SourcePaymentMode,
  type SourceProductType,
  type SourceStatus,
  type UpdateSourceInput,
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

// What is typed in each step of the form, as text until it is sent.
export type DetailsDraft = {
  name: string;
  ownerName: string;
  phone: string;
  whatsapp: string;
  community: "" | "yes" | "no";
  whatsappCommunity: string;
};
export type AddressDraft = {
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: string;
  longitude: string;
};
export type CategoriesDraft = { categories: SourceCategory[]; fabrics: SourceFabric[]; otherFabrics: string };
export type NotesDraft = { notes: string; gstin: string; paymentModes: SourcePaymentMode[]; labelling: SourceLabelling | "" };

export const detailsDraft = (source?: SourceDetail): DetailsDraft => ({
  name: source?.name ?? "",
  ownerName: source?.ownerName ?? "",
  phone: source?.phone ?? "",
  whatsapp: source?.whatsapp ?? "",
  community: source?.hasWhatsappCommunity === true ? "yes" : source?.hasWhatsappCommunity === false ? "no" : "",
  whatsappCommunity: source?.whatsappCommunity ?? "",
});
export const addressDraft = (source?: SourceDetail): AddressDraft => ({
  address: source?.address ?? "",
  city: source?.city ?? "",
  state: source?.state ?? "",
  pincode: source?.pincode ?? "",
  latitude: source?.latitude?.toString() ?? "",
  longitude: source?.longitude?.toString() ?? "",
});
export const categoriesDraft = (source: SourceDetail): CategoriesDraft => ({
  categories: source.categories,
  fabrics: source.fabrics,
  otherFabrics: source.otherFabrics ?? "",
});
export const notesDraft = (source: SourceDetail): NotesDraft => ({
  notes: source.notes ?? "",
  gstin: source.gstin ?? "",
  paymentModes: source.paymentModes,
  labelling: source.labelling ?? "",
});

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
  gstin: "GST number",
  notes: "notes",
  otherFabrics: "other fabrics",
  productName: "product",
  category: "category",
  unit: "unit",
  moq: "minimum order",
  qualityRating: "quality",
};

function describeProblem(issue: { path: PropertyKey[]; message: string } | undefined): string {
  if (!issue) return "Check the details and try again.";
  const field = FIELD_NAMES[String(issue.path[0] ?? "")];
  if (issue.message === "Enter a valid phone number") return `Enter a valid ${field ?? "phone number"} (10 to 13 digits).`;
  if (issue.path[0] === "whatsappCommunity") return `${issue.message}.`;
  if (issue.message === "Enter a 6-digit pincode") return "Enter a 6-digit pincode.";
  if (issue.message.startsWith("Latitude and longitude")) return "Give both latitude and longitude, or neither.";
  if (issue.message.startsWith("Enter a valid 15-character GSTIN")) return `${issue.message}.`;
  return field ? `Check the ${field}.` : "Check the details and try again.";
}

// Checked against the same rules as the server. An emptied field is sent as
// null, so it is cleared rather than left as it was.
function checked(values: UpdateSourceInput): Built<UpdateSourceInput> {
  const parsed = UpdateSourceSchema.safeParse(values);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: describeProblem(parsed.error.issues[0]) };
}

export function detailsBody(draft: DetailsDraft): Built<UpdateSourceInput> {
  const result = checked({
    name: draft.name,
    ownerName: draft.ownerName,
    phone: draft.phone,
    whatsapp: draft.whatsapp,
    hasWhatsappCommunity: draft.community === "yes",
    whatsappCommunity: draft.community === "yes" ? draft.whatsappCommunity.trim() || null : null,
  });
  if (result.ok && draft.community === "") return { ok: false, error: "Say whether they have a WhatsApp community, or choose Not available." };
  return result;
}

const coordinate = (text: string) => (text.trim() === "" ? null : Number(text));

export function addressBody(draft: AddressDraft): Built<UpdateSourceInput> {
  if ((draft.latitude.trim() === "") !== (draft.longitude.trim() === "")) {
    return { ok: false, error: "Give both latitude and longitude, or neither." };
  }
  return checked({
    address: draft.address,
    city: draft.city,
    state: draft.state,
    pincode: draft.pincode,
    latitude: coordinate(draft.latitude),
    longitude: coordinate(draft.longitude),
  });
}

export const categoriesBody = (draft: CategoriesDraft): Built<UpdateSourceInput> =>
  checked({ categories: draft.categories, fabrics: draft.fabrics, otherFabrics: draft.otherFabrics.trim() || null });

export const notesBody = (draft: NotesDraft): Built<UpdateSourceInput> =>
  checked({
    notes: draft.notes.trim() || null,
    gstin: draft.gstin.trim() || null,
    paymentModes: draft.paymentModes,
    labelling: draft.labelling || null,
  });

// A new supplier needs its first two steps before it can be saved.
export function newSourceBody(details: DetailsDraft, address: AddressDraft): Built<CreateSourceInput> {
  const first = detailsBody(details);
  if (!first.ok) return first;
  const second = addressBody(address);
  if (!second.ok) return second;
  const given = Object.fromEntries(Object.entries({ ...first.value, ...second.value }).filter(([, value]) => value !== null));
  const parsed = CreateSourceSchema.safeParse(given);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: describeProblem(parsed.error.issues[0]) };
}

export type OfferingDraft = {
  productName: string;
  productType: SourceProductType | "";
  specification: string;
  unit: string;
  moq: string;
  qualityRating: string;
};

export function offeringBody(draft: OfferingDraft): Built<CreateSourceOfferingInput> {
  if (!draft.productType) return { ok: false, error: "Choose what type of product it is." };
  const parsed = CreateSourceOfferingSchema.safeParse({
    productName: draft.productName.trim(),
    productType: draft.productType,
    category: productTypePath(draft.productType),
    unit: draft.unit.trim(),
    qualityRating: Number(draft.qualityRating),
    ...(draft.specification.trim() ? { specification: draft.specification.trim() } : {}),
    ...(draft.moq.trim() ? { moq: Number(draft.moq) } : {}),
  });
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: describeProblem(parsed.error.issues[0]) };
}
