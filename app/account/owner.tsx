import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { Stack } from "expo-router";
import {
  OWNER_DASHBOARD_RANGES,
  type OwnerDashboard,
  type OwnerDashboardRange,
  type OwnerOrderRow,
} from "@geekbase-labs/shared-types";

import { SignInRequired } from "../../src/components/account/sign-in-required";
import { formatPaise } from "../../src/lib/catalog-api";
import { formatOrderDate } from "../../src/lib/order-status";
import { useOwnerDashboard, useOwnerMe } from "../../src/lib/owner-api";

export default function OwnerScreen() {
  return (
    <SignInRequired>
      <Stack.Screen options={{ title: "Owner dashboard" }} />
      <Owner />
    </SignInRequired>
  );
}

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

function orderStatusLabel(o: OwnerOrderRow): string {
  if (o.paymentStatus === "refunded") return "Refunded";
  if (o.paymentStatus === "refund_due") return "Refund due";
  if (o.status === "pending") return o.paymentStatus === "failed" ? "Payment failed" : "Awaiting payment";
  return { paid: "To ship", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" }[o.status];
}

// The same figures as the website's /owner page, laid out for a phone.
function Owner() {
  const me = useOwnerMe();
  const [range, setRange] = useState<OwnerDashboardRange>("30d");
  const isOwner = Boolean(me.data?.owner);
  const dashboard = useOwnerDashboard(range, isOwner);

  if (me.isLoading) return <Centered><ActivityIndicator /></Centered>;
  if (me.isError) return <Centered><Text className="text-sm text-red-600">{me.error.message}</Text></Centered>;
  if (!isOwner) {
    return (
      <Centered testID="owner-not-linked">
        <Text className="text-center text-base font-semibold text-neutral-900">
          {me.data?.needsEmailVerification
            ? "Verify your email to open your dashboard."
            : "This account is not linked to a product owner."}
        </Text>
        <Text className="mt-1 text-center text-sm text-neutral-500">
          {me.data?.needsEmailVerification
            ? "Your email is on our owners list but is not verified on this account yet."
            : "If you supply products to Pimkart, ask us to add your email to your owner record."}
        </Text>
      </Centered>
    );
  }

  const data = dashboard.data;
  return (
    <ScrollView className="flex-1 bg-neutral-50" contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text className="text-xs text-neutral-500">
        {data
          ? `${data.owner.code} · ${data.owner.name} · commission ${data.owner.commissionPercent}%`
          : `${me.data?.owner?.code} · ${me.data?.owner?.name}`}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {OWNER_DASHBOARD_RANGES.map((r) => (
          <Pressable
            key={r.value}
            accessibilityRole="button"
            accessibilityState={{ selected: range === r.value }}
            onPress={() => setRange(r.value)}
            className={`rounded-full px-3 py-1.5 ${range === r.value ? "bg-[#0b1f5c]" : "border border-neutral-200 bg-white"}`}
          >
            <Text className={`text-xs font-medium ${range === r.value ? "text-white" : "text-neutral-700"}`}>
              {r.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {dashboard.isError ? (
        <Text className="text-sm text-red-600">{dashboard.error.message}</Text>
      ) : !data ? (
        <ActivityIndicator />
      ) : (
        <View style={{ gap: 12, opacity: dashboard.isFetching ? 0.6 : 1 }}>
          <Summary data={data} />
          <Statuses data={data} />
          <Sales data={data} />
          <ToShip orders={data.orders.filter((o) => o.shipTo)} />
          <Products data={data} />
          <Orders orders={data.orders} />
        </View>
      )}
    </ScrollView>
  );
}

function Centered({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <View testID={testID} className="flex-1 items-center justify-center bg-white px-6">
      {children}
    </View>
  );
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View className="rounded-2xl bg-white p-4 shadow-sm">
      {title ? <Text className="mb-2 text-sm font-semibold text-neutral-900">{title}</Text> : null}
      {children}
    </View>
  );
}

function Tile({ label, value, note, testID }: { label: string; value: string; note?: string; testID?: string }) {
  return (
    <View testID={testID} className="w-[48%] rounded-2xl bg-white p-3 shadow-sm">
      <Text className="text-xs text-neutral-500">{label}</Text>
      <Text className="mt-0.5 text-xl font-bold text-neutral-900">{value}</Text>
      {note ? <Text className="text-[11px] text-neutral-500">{note}</Text> : null}
    </View>
  );
}

function Summary({ data }: { data: OwnerDashboard }) {
  const s = data.summary;
  return (
    <View className="flex-row flex-wrap justify-between" style={{ rowGap: 10 }}>
      <Tile testID="owner-revenue" label="Sales" value={rupees(s.revenueInPaise)} note="Paid orders" />
      <Tile
        testID="owner-earnings"
        label="Your earnings"
        value={rupees(s.earningsInPaise)}
        note={`After ${rupees(s.commissionInPaise)} commission`}
      />
      <Tile label="Orders" value={String(s.orderCount)} note={`${s.unitsSold} units`} />
      <Tile label="Average order" value={rupees(s.averageOrderValueInPaise)} />
      <Tile label="Products" value={String(s.productCount)} note={`${s.activeProductCount} live`} />
      <Tile label="Cancelled / refunded" value={rupees(s.cancelledOrRefundedInPaise)} note="Not counted" />
    </View>
  );
}

function Statuses({ data }: { data: OwnerDashboard }) {
  const c = data.statusCounts;
  const rows: [string, number, boolean?][] = [
    ["To ship now", c.awaitingShipment, true],
    ["Awaiting payment", c.awaitingPayment],
    ["Shipped", c.shipped],
    ["Delivered", c.delivered],
    ["Cancelled", c.cancelled],
    ["Refunded", c.refunded],
  ];
  return (
    <Card title="Orders by status">
      {rows.map(([label, value, strong]) => (
        <View key={label} className="flex-row justify-between py-1">
          <Text className={`text-sm ${strong && value > 0 ? "font-semibold text-orange-600" : "text-neutral-700"}`}>
            {label}
          </Text>
          <Text className="text-sm font-semibold text-neutral-900">{value}</Text>
        </View>
      ))}
    </Card>
  );
}

// One series, so a plain column strip: tap a bar for its figures.
function Sales({ data }: { data: OwnerDashboard }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.sales.map((p) => p.revenueInPaise));
  const shown = active !== null ? data.sales[active] : undefined;
  const label = (period: string) =>
    data.bucket === "month"
      ? new Date(`${period}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })
      : formatOrderDate(`${period}T00:00:00Z`);
  return (
    <Card title={`Sales by ${data.bucket}`}>
      <Text className="mb-2 text-xs text-neutral-500">
        {shown
          ? `${label(shown.period)}: ${rupees(shown.revenueInPaise)} sales · ${rupees(shown.earningsInPaise)} yours · ${shown.unitsSold} units`
          : `Peak ${rupees(max === 1 ? 0 : max)} · tap a bar for its figures`}
      </Text>
      <View className="h-32 flex-row items-end" style={{ gap: 1 }}>
        {data.sales.map((p, i) => (
          <Pressable
            key={p.period}
            onPress={() => setActive(active === i ? null : i)}
            accessibilityLabel={`${label(p.period)}: ${rupees(p.revenueInPaise)}`}
            className="h-full flex-1 justify-end"
          >
            <View
              className="rounded-t bg-[#0b1f5c]"
              style={{
                height: `${(p.revenueInPaise / max) * 100}%`,
                opacity: active === null || active === i ? 1 : 0.4,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View className="mt-1 h-px bg-neutral-300" />
    </Card>
  );
}

function ToShip({ orders }: { orders: OwnerOrderRow[] }) {
  if (orders.length === 0) return null;
  return (
    <Card title={`Paid and waiting to ship (${orders.length})`}>
      {orders.map((o, i) => (
        <View key={o.orderId} testID="owner-to-ship-order" className={`py-2 ${i > 0 ? "border-t border-neutral-100" : ""}`}>
          <Text className="text-xs text-neutral-500">
            #{o.orderId.slice(0, 8)} · {formatOrderDate(o.placedAt)}
          </Text>
          {o.items.map((item, j) => (
            <Text key={j} className="text-sm text-neutral-900">
              {item.quantity} × {item.name}
              {item.options ? <Text className="text-xs text-neutral-500"> ({item.options})</Text> : null}
            </Text>
          ))}
          {o.shipTo ? (
            <Text selectable className="mt-1 text-xs leading-5 text-neutral-700">
              {o.shipTo.fullName}
              {"\n"}
              {o.shipTo.line1}
              {o.shipTo.line2 ? `, ${o.shipTo.line2}` : ""}
              {"\n"}
              {o.shipTo.city}, {o.shipTo.state} {o.shipTo.postalCode}
              {"\n"}
              {o.shipTo.phone}
            </Text>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function Products({ data }: { data: OwnerDashboard }) {
  return (
    <Card title={`Your listed products (${data.products.length})`}>
      {data.products.length === 0 ? (
        <Text className="text-sm text-neutral-500">No products are listed under you yet.</Text>
      ) : (
        data.products.map((p, i) => (
          <View key={p.id} className={`flex-row justify-between gap-3 py-2 ${i > 0 ? "border-t border-neutral-100" : ""}`}>
            <View className="flex-1">
              <Text className="text-sm font-medium text-neutral-900" numberOfLines={2}>{p.name}</Text>
              <Text className="text-xs text-neutral-500">
                {p.code} · {p.isActive ? "Live" : "Hidden"} · stock {p.stock ?? "—"} · {formatPaise(p.priceInPaise)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-sm font-semibold text-neutral-900">{rupees(p.revenueInPaise)}</Text>
              <Text className="text-xs text-neutral-500">{p.unitsSold} sold</Text>
            </View>
          </View>
        ))
      )}
    </Card>
  );
}

function Orders({ orders }: { orders: OwnerOrderRow[] }) {
  return (
    <Card title="Orders">
      {orders.length === 0 ? (
        <Text className="text-sm text-neutral-500">No orders in this period.</Text>
      ) : (
        orders.map((o, i) => (
          <View key={o.orderId} className={`py-2 ${i > 0 ? "border-t border-neutral-100" : ""}`}>
            <View className="flex-row justify-between">
              <Text className="text-xs text-neutral-500">
                {formatOrderDate(o.placedAt)} · #{o.orderId.slice(0, 8)}
              </Text>
              <Text className="text-xs font-semibold text-neutral-700">{orderStatusLabel(o)}</Text>
            </View>
            {o.items.map((item, j) => (
              <Text key={j} className="text-sm text-neutral-900">
                {item.quantity} × {item.name}
              </Text>
            ))}
            <Text className="text-xs text-neutral-500">
              {formatPaise(o.revenueInPaise)} sales ·{" "}
              {o.status === "cancelled" || o.paymentStatus === "refunded" || o.paymentStatus === "refund_due"
                ? "not counted"
                : `${formatPaise(o.earningsInPaise)} yours`}
            </Text>
          </View>
        ))
      )}
    </Card>
  );
}
