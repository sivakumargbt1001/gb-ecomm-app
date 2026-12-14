import type { Order } from "@geekbase-labs/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert } from "react-native";

import { getOrder, listOrders, payOrder, reorder } from "./order-api";
import { payWithRazorpay } from "./payment";
import { useSiteTheme } from "./site-theme-context";
import { listOrderShipments } from "./shipping-api";

export const ORDERS_KEY = ["orders"] as const;
const CART_KEY = ["cart"] as const;

export function orderKey(id: string) {
  return [...ORDERS_KEY, id] as const;
}

export function useOrders(enabled: boolean) {
  const query = useQuery({
    queryKey: ORDERS_KEY,
    queryFn: listOrders,
    enabled,
  });

  return {
    orders: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useOrderShipments(id: string, enabled: boolean) {
  const query = useQuery({
    queryKey: [...orderKey(id), "shipments"],
    queryFn: () => listOrderShipments(id),
    enabled,
  });

  return { shipments: query.data ?? [] };
}

export function useOrder(id: string, enabled: boolean) {
  const query = useQuery({
    queryKey: orderKey(id),
    queryFn: () => getOrder(id),
    enabled,
  });

  return {
    order: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
  };
}

// Pays an order still waiting for payment. Either way the orders are
// refetched, so a capture the webhook has already recorded shows at once.
export function usePayOrder() {
  const queryClient = useQueryClient();
  const { siteName } = useSiteTheme();

  return useMutation({
    mutationFn: async (order: Order) => {
      const { razorpay } = await payOrder(order.id);
      return payWithRazorpay(razorpay, {
        siteName,
        email: order.contactEmail,
        phone: order.contactPhone,
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ORDERS_KEY }),
  });
}

export function useBuyAgain() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderId: string) => reorder(orderId),
    onSuccess: ({ cart, skipped }) => {
      queryClient.setQueryData(CART_KEY, cart);
      const notice = skippedNotice(skipped);
      if (notice) Alert.alert("Some items were not added", notice);
    },
  });
}

// What a shopper is told when Buy again added some of an order but not all.
export function skippedNotice(skipped: number): string | null {
  if (skipped <= 0) return null;
  return skipped === 1
    ? "1 item from this order is no longer available, so it was not added."
    : `${skipped} items from this order are no longer available, so they were not added.`;
}
