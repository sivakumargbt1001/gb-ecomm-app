import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { invoiceKindLabel } from "@geekbase-labs/shared-types";

import { formatPaise } from "../../lib/catalog-api";
import { listOrderInvoices } from "../../lib/tax-api";

export function orderInvoicesKey(orderId: string) {
  return ["orders", orderId, "invoices"] as const;
}

// The order's GST documents, once a parcel has been booked and invoiced.
// Nothing shows before then.
export function OrderInvoices({ orderId }: { orderId: string }) {
  const { data: invoices = [] } = useQuery({
    queryKey: orderInvoicesKey(orderId),
    queryFn: () => listOrderInvoices(orderId),
  });
  if (invoices.length === 0) return null;

  return (
    <View className="mx-4 mb-3 rounded-2xl bg-white p-4 shadow-sm" testID="order-invoices">
      <Text className="mb-2 text-base font-semibold text-neutral-900">Invoices</Text>
      {invoices.map((invoice) => (
        <Pressable
          key={invoice.id}
          onPress={() =>
            router.push({ pathname: "/invoice/[id]", params: { id: invoice.id, orderId } })
          }
          accessibilityRole="button"
          className="flex-row items-center justify-between border-b border-neutral-100 py-3"
          testID="invoice-link"
        >
          <View className="flex-1 pr-3">
            <Text className="text-sm font-medium text-neutral-900">
              {invoiceKindLabel(invoice.kind)} · {invoice.number}
            </Text>
            <Text className="text-xs text-neutral-500">
              {invoice.supplier.legalName} · {formatPaise(invoice.totalInPaise)}
            </Text>
          </View>
          <Text className="text-sm font-medium text-neutral-800 underline">View</Text>
        </Pressable>
      ))}
    </View>
  );
}
