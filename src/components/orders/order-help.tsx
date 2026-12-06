import { Linking, Pressable, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { Order } from "@geekbase-labs/shared-types";

import { fetchSiteSettings } from "../../lib/site-settings-api";
import { SITE_SETTINGS_QUERY_KEY } from "../../lib/site-theme-context";

// "Need help with this order?": opens the store's own WhatsApp or email with
// the order number already typed, so support never has to ask for it. Hidden
// when the store has set neither.
export function OrderHelp({ order }: { order: Order }) {
  const { data } = useQuery({
    queryKey: SITE_SETTINGS_QUERY_KEY,
    queryFn: fetchSiteSettings,
    staleTime: 5 * 60 * 1000,
  });

  const ref = `#${order.id.slice(0, 8)}`;
  const message = `Hi, I need help with my order ${ref}.`;

  let whatsappHref: string | null = null;
  if (data?.socialLinks.whatsapp) {
    try {
      const url = new URL(data.socialLinks.whatsapp);
      url.searchParams.set("text", message);
      whatsappHref = url.toString();
    } catch {
      whatsappHref = null;
    }
  }
  const mailHref = data?.contactEmail
    ? `mailto:${data.contactEmail}?subject=${encodeURIComponent(`Order ${ref}`)}&body=${encodeURIComponent(message)}`
    : null;

  if (!whatsappHref && !mailHref) return null;

  const button = "rounded-lg border border-neutral-300 px-4 py-2";
  return (
    <View testID="order-help" className="mx-4 mb-3 gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <Text className="text-lg font-semibold text-neutral-900">Need help with this order?</Text>
      <View className="flex-row flex-wrap gap-3">
        {whatsappHref ? (
          <Pressable onPress={() => void Linking.openURL(whatsappHref!)} className={button}>
            <Text className="text-sm font-medium text-neutral-800">Chat on WhatsApp</Text>
          </Pressable>
        ) : null}
        {mailHref ? (
          <Pressable onPress={() => void Linking.openURL(mailHref)} className={button}>
            <Text className="text-sm font-medium text-neutral-800">Email us</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
