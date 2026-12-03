import { isValidPhone, type CartContactInput } from "@geekbase-labs/shared-types";
import { z } from "zod";

// The form's own rules, as on the website's checkout: the boxes start empty
// (""), which the API's CartContactSchema refuses as a phone or an email, so
// validating the form with that schema blocked a shopper who filled only one.
export const ContactFormSchema = z
  .object({
    contactEmail: z.union([z.literal(""), z.email("Enter a valid email address")]).optional(),
    contactPhone: z
      .union([z.literal(""), z.string().refine(isValidPhone, "Enter a valid phone number")])
      .optional(),
    whatsappOptIn: z.boolean().optional(),
  })
  .refine((v) => Boolean(v.contactEmail) || Boolean(v.contactPhone), {
    message: "Enter an email or a phone number so we can reach you.",
    path: ["contactEmail"],
  })
  .refine((v) => !v.whatsappOptIn || Boolean(v.contactPhone), {
    message: "A phone number is required for WhatsApp updates.",
    path: ["contactPhone"],
  });
export type ContactFormInput = z.infer<typeof ContactFormSchema>;

export function toCartContact(data: ContactFormInput): CartContactInput {
  return {
    contactEmail: data.contactEmail || null,
    contactPhone: data.contactPhone || null,
    whatsappOptIn: data.whatsappOptIn ?? false,
  };
}
