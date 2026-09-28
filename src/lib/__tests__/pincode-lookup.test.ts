import { describePincode, lookupPincode } from "../delivery-api";

const reply = (body: unknown, ok = true) =>
  jest.spyOn(global, "fetch").mockResolvedValue({ ok, json: async () => body } as Response);

describe("lookupPincode", () => {
  afterEach(() => jest.restoreAllMocks());

  it("reads the post office's district and state from India Post", async () => {
    reply([
      { Status: "Success", PostOffice: [{ Name: "Malviya Nagar", District: "South Delhi", State: "Delhi" }] },
    ]);
    await expect(lookupPincode("110017")).resolves.toEqual({
      name: "Malviya Nagar",
      district: "South Delhi",
      state: "Delhi",
    });
    await expect(describePincode("110017")).resolves.toBe("Malviya Nagar, South Delhi, Delhi");
  });

  it("gives nothing for a pincode India Post does not know", async () => {
    reply([{ Status: "Error", PostOffice: null }]);
    await expect(lookupPincode("999999")).resolves.toBeNull();
  });

  it("gives nothing when India Post cannot be reached", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("offline"));
    await expect(lookupPincode("110017")).resolves.toBeNull();
  });
});
