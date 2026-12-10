import { filePart } from "./file-part";
import type {
  CompareRow,
  CreatePriceQuoteInput,
  CreateSourceInput,
  CreateSourceOfferingInput,
  SourceCatalogLink,
  SourceCategoryCounts,
  SourceCategoryFilter,
  SourceDetail,
  SourceFileKind,
  SourceMediaKind,
  SourceListItem,
  SourceShopView,
  UpdateSourceInput,
  UpdateSourceOfferingInput,
} from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

export type SourceFilters = {
  search?: string;
  product?: string;
  category?: SourceCategoryFilter;
  state?: string;
  status?: string;
  minQuality?: number;
  maxPricePaise?: number;
  lat?: number;
  lng?: number;
  sort?: "recent" | "price" | "quality" | "distance";
  page?: number;
  pageSize?: number;
};

export type SourceListResult = {
  sources: SourceListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  categoryCounts: SourceCategoryCounts;
};

function queryString(values: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

export function listSources(filters: SourceFilters = {}): Promise<SourceListResult> {
  return apiFetch<SourceListResult>(`/api/sourcing/sources${queryString(filters)}`);
}

export async function compareProduct(filters: {
  product: string;
  state?: string;
  minQuality?: number;
  lat?: number;
  lng?: number;
}): Promise<CompareRow[]> {
  const data = await apiFetch<{ rows: CompareRow[] }>(`/api/sourcing/compare${queryString(filters)}`);
  return data.rows;
}

type SourceAnswer = { source: SourceDetail };

export async function getSource(id: string): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/sources/${id}`)).source;
}

export async function createSource(input: CreateSourceInput): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>("/api/sourcing/sources", { method: "POST", body: input })).source;
}

export async function updateSource(id: string, input: UpdateSourceInput): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/sources/${id}`, { method: "PATCH", body: input })).source;
}

export async function deleteSource(id: string): Promise<void> {
  await apiFetch<void>(`/api/sourcing/sources/${id}`, { method: "DELETE" });
}

export async function addOffering(sourceId: string, input: CreateSourceOfferingInput): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/sources/${sourceId}/offerings`, { method: "POST", body: input })).source;
}

export async function updateOffering(id: string, input: UpdateSourceOfferingInput): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/offerings/${id}`, { method: "PATCH", body: input })).source;
}

export async function deleteOffering(id: string): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/offerings/${id}`, { method: "DELETE" })).source;
}

export async function addQuote(offeringId: string, input: CreatePriceQuoteInput): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/offerings/${offeringId}/quotes`, { method: "POST", body: input })).source;
}

// What the camera hands back: a file on the phone, not a Blob.
export type PickedPhoto = { uri: string; mimeType?: string | undefined; fileName?: string | null | undefined };

// Where and when the camera took it, and what it shows.
export type PhotoProof = {
  kind: SourceMediaKind;
  shopView?: SourceShopView;
  offeringId?: string;
  latitude: number;
  longitude: number;
  capturedAt: string;
};

export async function uploadSourcePhoto(sourceId: string, photo: PickedPhoto, proof: PhotoProof): Promise<SourceDetail> {
  const form = new FormData();
  form.append("file", filePart(photo.uri, photo.fileName ?? "photo.jpg", photo.mimeType ?? "image/jpeg"));
  form.append("kind", proof.kind);
  if (proof.shopView) form.append("shopView", proof.shopView);
  if (proof.offeringId) form.append("offeringId", proof.offeringId);
  form.append("latitude", String(proof.latitude));
  form.append("longitude", String(proof.longitude));
  form.append("capturedAt", proof.capturedAt);
  return (await apiFetch<SourceAnswer>(`/api/sourcing/sources/${sourceId}/media`, { method: "POST", body: form })).source;
}

// Hands the supplier to a super admin. The server checks the same list the
// app shows and answers with what is still missing.
export async function submitSource(id: string): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/sources/${id}/submit`, { method: "POST" })).source;
}

export type PickedCatalog = { uri: string; name: string; mimeType: string };

export async function uploadSourceCatalog(sourceId: string, file: PickedCatalog, kind: SourceFileKind): Promise<SourceDetail> {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", filePart(file.uri, file.name, file.mimeType));
  return (await apiFetch<SourceAnswer>(`/api/sourcing/sources/${sourceId}/catalogs`, { method: "POST", body: form })).source;
}

// A link that opens the file in the phone's browser for a few minutes.
export async function sourceCatalogLink(id: string): Promise<SourceCatalogLink> {
  return apiFetch<SourceCatalogLink>(`/api/sourcing/catalogs/${id}/link`, { method: "POST" });
}

export async function deleteSourceCatalog(id: string): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/catalogs/${id}`, { method: "DELETE" })).source;
}

export async function deleteSourcePhoto(id: string): Promise<SourceDetail> {
  return (await apiFetch<SourceAnswer>(`/api/sourcing/media/${id}`, { method: "DELETE" })).source;
}
