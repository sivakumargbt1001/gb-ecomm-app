import { ContactFormSchema, toCartContact } from "../checkout-contact";

// The form starts with both boxes empty (""), and a shopper may fill either.
describe("ContactFormSchema", () => {
  it("accepts an email with the phone box left empty", () => {
    const result = ContactFormSchema.safeParse({
      contactEmail: "asha@example.in",
      contactPhone: "",
      whatsappOptIn: false,
    });
    expect(result.success).toBe(true);
  });

  it("accepts a phone with the email box left empty", () => {
    const result = ContactFormSchema.safeParse({
      contactEmail: "",
      contactPhone: "+919876543210",
      whatsappOptIn: false,
    });
    expect(result.success).toBe(true);
  });

  it("asks for one of them when both are empty, under the email box", () => {
    const result = ContactFormSchema.safeParse({ contactEmail: "", contactPhone: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["contactEmail"]);
  });

  it("refuses a malformed email or phone", () => {
    expect(ContactFormSchema.safeParse({ contactEmail: "asha@", contactPhone: "" }).success).toBe(
      false,
    );
    expect(
      ContactFormSchema.safeParse({ contactEmail: "", contactPhone: "+91123" }).success,
    ).toBe(false);
  });

  it("needs a phone for WhatsApp updates", () => {
    const result = ContactFormSchema.safeParse({
      contactEmail: "asha@example.in",
      contactPhone: "",
      whatsappOptIn: true,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["contactPhone"]);
  });
});

describe("toCartContact", () => {
  it("sends an empty box as null, not as an empty string", () => {
    expect(toCartContact({ contactEmail: "asha@example.in", contactPhone: "" })).toEqual({
      contactEmail: "asha@example.in",
      contactPhone: null,
      whatsappOptIn: false,
    });
  });
});
