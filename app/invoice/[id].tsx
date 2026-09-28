import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  formatGstRate,
  invoiceKindLabel,
  type InvoiceParty,
  type TaxInvoice,
} from "@geekbase-labs/shared-types";

import { orderInvoicesKey } from "../../src/components/orders/order-invoices";
import { formatPaise } from "../../src/lib/catalog-api";
import { useSiteTheme } from "../../src/lib/site-theme-context";
import { listOrderInvoices } from "../../src/lib/tax-api";

function Party({ title, party }: { title: string; party: InvoiceParty }) {
  return (
    <View className="gap-0.5">
      <Text className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{title}</Text>
      <Text className="font-semibold text-neutral-900">{party.legalName}</Text>
      <Text className="text-sm text-neutral-700">{party.address}</Text>
      <Text className="text-sm text-neutral-700">
        {party.stateName ?? "—"}
        {party.stateCode ? ` (${party.stateCode})` : ""}
      </Text>
      {party.gstin ? <Text className="text-sm text-neutral-700">GSTIN: {party.gstin}</Text> : null}
    </View>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row justify-between py-0.5">
      <Text className={strong ? "font-semibold text-neutral-900" : "text-neutral-500"}>{label}</Text>
      <Text className={strong ? "font-semibold text-neutral-900" : "text-neutral-900"}>{value}</Text>
    </View>
  );
}

function InvoiceBody({ invoice, siteName }: { invoice: TaxInvoice; siteName: string }) {
  const intra = invoice.supplyType === "intra";
  const issued = new Date(invoice.issuedAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return (
    <View className="gap-5" testID="tax-invoice">
      <View className="gap-1">
        <Text className="text-xl font-bold text-neutral-900">{invoiceKindLabel(invoice.kind)}</Text>
        <Text className="text-sm text-neutral-500">
          {invoice.kind === "delivery" ? `Issued by ${siteName} for delivery` : `Sold through ${siteName}`}
        </Text>
        <Text className="text-sm text-neutral-900" testID="invoice-number">
          {invoice.number} · {issued}
        </Text>
        {invoice.originalNumber ? (
          <Text className="text-sm text-neutral-700">Against invoice {invoice.originalNumber}</Text>
        ) : null}
      </View>

      <Party title={invoice.kind === "delivery" ? "Service provider" : "Sold by"} party={invoice.supplier} />
      <Party title="Billed & shipped to" party={invoice.recipient} />

      <View className="gap-3 border-t border-neutral-200 pt-4">
        {invoice.lines.map((line, index) => (
          <View key={index} className="gap-0.5 border-b border-neutral-100 pb-3" testID="invoice-line">
            <Text className="font-medium text-neutral-900">{line.description}</Text>
            <Text className="text-xs text-neutral-500">
              {invoice.kind === "delivery" ? "SAC" : "HSN"} {line.hsnCode} · {line.quantity} ×{" "}
              {formatPaise(line.unitPriceInPaise)} · GST {formatGstRate(line.gstRateBps)}
            </Text>
            {line.discountInPaise ? (
              <Row label="Discount" value={`−${formatPaise(line.discountInPaise)}`} />
            ) : null}
            <Row label="Taxable value" value={formatPaise(line.taxableInPaise)} />
            {intra ? (
              <>
                <Row label="CGST" value={formatPaise(line.cgstInPaise)} />
                <Row label="SGST" value={formatPaise(line.sgstInPaise)} />
              </>
            ) : (
              <Row label="IGST" value={formatPaise(line.igstInPaise)} />
            )}
            <Row label="Line total" value={formatPaise(line.totalInPaise)} strong />
          </View>
        ))}
      </View>

      <View testID="invoice-totals">
        <Row label="Taxable value" value={formatPaise(invoice.taxableInPaise)} />
        {intra ? (
          <>
            <Row label="CGST" value={formatPaise(invoice.cgstInPaise)} />
            <Row label="SGST" value={formatPaise(invoice.sgstInPaise)} />
          </>
        ) : (
          <Row label="IGST" value={formatPaise(invoice.igstInPaise)} />
        )}
        <Row
          label={invoice.kind === "credit_note" ? "Credit total" : "Invoice total"}
          value={formatPaise(invoice.totalInPaise)}
          strong
        />
      </View>

      <Text className="text-xs text-neutral-500">
        Prices include GST. Place of supply: {invoice.recipient.stateName ?? "—"}. Tax payable on
        reverse charge: No. Print or download this invoice from the website&apos;s order page.
      </Text>
    </View>
  );
}

export default function InvoiceScreen() {
  const { id, orderId } = useLocalSearchParams<{ id: string; orderId: string }>();
  const { siteName } = useSiteTheme();
  const { data, isLoading, error } = useQuery({
    queryKey: orderInvoicesKey(orderId ?? ""),
    queryFn: () => listOrderInvoices(orderId ?? ""),
    enabled: Boolean(orderId),
  });
  const invoice = data?.find((candidate) => candidate.id === id);

  return (
    <ScrollView className="flex-1 bg-white" contentContainerStyle={{ padding: 20 }}>
      <Stack.Screen options={{ headerShown: true, title: invoice?.number ?? "Invoice" }} />
      {isLoading ? (
        <View className="items-center py-10">
          <ActivityIndicator />
        </View>
      ) : invoice ? (
        <InvoiceBody invoice={invoice} siteName={siteName} />
      ) : (
        <Text className="text-sm text-red-600" testID="invoice-error">
          {error?.message ?? "Invoice not found"}
        </Text>
      )}
    </ScrollView>
  );
}
