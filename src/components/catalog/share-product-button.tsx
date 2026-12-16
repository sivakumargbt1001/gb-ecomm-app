import { Pressable, Share } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { withShareCode } from "@geekbase-labs/shared-types";

import { apiFetch } from "../../lib/api-client";
import { useAuthStore } from "../../lib/auth-store";

const WEBSITE_URL = process.env.EXPO_PUBLIC_WEBSITE_URL ?? "https://pimkart.com";

// Opens the phone's share sheet with the product's short website link
// (/p/<code>, which redirects to the full page). Signed in,
// the link carries the shopper's share code, so an order it leads to is
// credited to them (see shared-types share.ts); a guest shares the plain link.
export function ShareProductButton({ code: productCode, productName }: { code: string; productName: string }) {
  const signedIn = useAuthStore((state) => state.status === "authenticated");
  const code = useQuery({
    queryKey: ["share-code"],
    queryFn: async () => (await apiFetch<{ code: string }>("/api/shares/me")).code,
    enabled: signedIn,
    staleTime: Infinity,
  });

  const share = async () => {
    // /p/:code redirects to the product's full address and keeps ?sh=.
    const link = withShareCode(
      `${WEBSITE_URL.replace(/\/$/, "")}/p/${encodeURIComponent(productCode)}`,
      signedIn ? code.data : null,
    );
    try {
      // Only the link: any text with it lands in a WhatsApp status too, and
      // the preview card already shows the name and photo.
      await Share.share({ message: link });
    } catch {
      // Closing the sheet is not an error.
    }
  };

  return (
    <Pressable
      onPress={() => void share()}
      accessibilityRole="button"
      accessibilityLabel={`Share ${productName}`}
      hitSlop={8}
      className="h-10 w-10 items-center justify-center rounded-full border border-neutral-200 active:bg-neutral-100"
      testID="share-product"
    >
      <Ionicons name="share-social-outline" size={20} color="#111111" />
    </Pressable>
  );
}
