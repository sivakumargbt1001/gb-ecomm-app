import type { CreateReturnInput, ReturnRequest, ReturnSizeOptions } from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";
import { filePart } from "./file-part";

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

export type PickedVideo = { uri: string; name: string; mimeType: string };

// The unboxing video goes up first; its key then rides on the request.
export async function uploadReturnVideo(orderId: string, video: PickedVideo): Promise<string> {
  const form = new FormData();
  form.append("orderId", orderId);
  form.append("file", filePart(video.uri, video.name, video.mimeType));
  const data = await apiFetch<{ videoKey: string }>("/api/returns/video", { method: "POST", body: form });
  return data.videoKey;
}

export async function getReturnSizes(orderId: string): Promise<ReturnSizeOptions> {
  return apiFetch<ReturnSizeOptions>(`/api/returns/orders/${orderId}/sizes`);
}
