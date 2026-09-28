import type { TaxInvoice } from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

// Every GST document on the shopper's own order: an invoice per booked
// parcel, the delivery invoice, and a credit note for a cancelled parcel.
export async function listOrderInvoices(orderId: string): Promise<TaxInvoice[]> {
  const data = await apiFetch<{ invoices: TaxInvoice[] }>(
    `/api/tax/orders/${encodeURIComponent(orderId)}/invoices`,
  );
  return data.invoices;
}
