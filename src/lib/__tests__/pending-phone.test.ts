import type { User } from "@geekbase-labs/shared-types";

import { confirmContactChange } from "../account-api";
import { ApiError, apiFetch, isPhoneUnverified } from "../api-client";
import { settlePendingPhone, usePendingPhone } from "../pending-phone";

jest.mock("../account-api", () => ({ confirmContactChange: jest.fn() }));
const confirm = confirmContactChange as jest.MockedFunction<typeof confirmContactChange>;

const PHONE = "+919876543210";
const account = { id: "a1", role: "admin", phone: PHONE, phoneVerified: false } as User;

beforeEach(() => {
  confirm.mockReset();
  usePendingPhone.getState().setPending({ phone: PHONE, code: "123456" });
});

describe("settling a number that was refused at phone sign-in", () => {
  it("verifies it with the code already entered, once", async () => {
    const verified = { ...account, phoneVerified: true } as User;
    confirm.mockResolvedValue(verified);

    await expect(settlePendingPhone(account)).resolves.toEqual({ user: verified, unproven: false });
    expect(confirm).toHaveBeenCalledWith({ kind: "phone", phone: PHONE, code: "123456" });
    expect(usePendingPhone.getState().pending).toBeNull();

    await expect(settlePendingPhone(account)).resolves.toEqual({ user: account, unproven: false });
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("still signs them in when the code no longer works", async () => {
    confirm.mockRejectedValue(new Error("Code has expired"));
    await expect(settlePendingPhone(account)).resolves.toEqual({ user: account, unproven: true });
  });

  it("never spends the code on an account that holds a different number", async () => {
    const other = { ...account, phone: null } as User;
    await expect(settlePendingPhone(other)).resolves.toEqual({ user: other, unproven: true });
    expect(confirm).not.toHaveBeenCalled();
  });
});

describe("recognising the refusal", () => {
  it("reads the code the backend sends next to the message", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: "Not verified yet", code: "phone_unverified" }),
    }) as unknown as typeof fetch;

    const error: unknown = await apiFetch("/api/auth/otp/verify").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe("Not verified yet");
    expect(isPhoneUnverified(error)).toBe(true);
    expect(isPhoneUnverified(new Error("Incorrect code"))).toBe(false);
  });
});
