import type { CreateReturnInput, ReturnRequest } from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

export async function listMyReturns(): Promise<ReturnRequest[]> {
  const data = await apiFetch<{ returns: ReturnRequest[] }>("/api/returns");
  return data.returns;
}

export async function createReturn(input: CreateReturnInput): Promise<ReturnRequest> {
  const data = await apiFetch<{ return: ReturnRequest }>("/api/returns", {
    method: "POST",
    body: input,
  });
  return data.return;
}
