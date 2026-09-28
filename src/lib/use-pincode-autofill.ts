import { canonicalStateName } from "@geekbase-labs/shared-types";
import { useEffect, useRef } from "react";
import type { FieldValues, Path, PathValue, UseFormReturn } from "react-hook-form";

import { lookupPincode } from "./delivery-api";

// Fills an address form's state from its pincode, and its city too while the
// shopper has left that empty. The state is overwritten on purpose: a
// pincode belongs to exactly one state, and a mismatch would send the parcel
// one way (Delhivery routes by pincode) and tax the invoice another.
export function usePincodeAutofill<T extends FieldValues, U extends FieldValues = T>(
  form: UseFormReturn<T, unknown, U>,
) {
  const postalCode = String(form.watch("postalCode" as Path<T>) ?? "").trim();
  const lastLooked = useRef<string | null>(null);

  useEffect(() => {
    if (!/^\d{6}$/.test(postalCode) || postalCode === lastLooked.current) return;
    lastLooked.current = postalCode;
    let cancelled = false;
    void lookupPincode(postalCode).then((office) => {
      if (cancelled || !office?.state) return;
      const set = (name: string, value: string) =>
        form.setValue(name as Path<T>, value as PathValue<T, Path<T>>, {
          shouldDirty: true,
          shouldValidate: true,
        });
      set("state", canonicalStateName(office.state));
      const city = String(form.getValues("city" as Path<T>) ?? "").trim();
      if (!city && office.district) set("city", office.district);
    });
    return () => {
      cancelled = true;
    };
  }, [postalCode, form]);
}
