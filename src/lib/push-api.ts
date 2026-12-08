import type { PushDevice, RegisterPushDevice } from "@geekbase-labs/shared-types";

import { apiFetch } from "./api-client";

// Devices belong to a signed-in shopper, so these ride the auth token the api
// client already carries.
export async function registerPushDevice(
  input: RegisterPushDevice,
): Promise<PushDevice> {
  const data = await apiFetch<{ device: PushDevice }>(
    "/api/notifications/devices",
    { method: "POST", body: input },
  );
  return data.device;
}

export async function listPushDevices(): Promise<PushDevice[]> {
  const data = await apiFetch<{ devices: PushDevice[] }>(
    "/api/notifications/devices",
  );
  return data.devices;
}

export async function removePushDevice(token: string): Promise<void> {
  // An Expo token is wrapped in brackets, which would not survive a raw path.
  await apiFetch(`/api/notifications/devices/${encodeURIComponent(token)}`, {
    method: "DELETE",
  });
}

// A guest's phone, after they said yes to sale and new-arrival alerts. No
// login: the backend keeps the token only as that consent.
export async function registerGuestPushDevice(input: RegisterPushDevice): Promise<void> {
  await apiFetch("/api/notifications/devices/guest", { method: "POST", body: input });
}

export async function removeGuestPushDevice(token: string): Promise<void> {
  await apiFetch(`/api/notifications/devices/guest/${encodeURIComponent(token)}`, { method: "DELETE" });
}
