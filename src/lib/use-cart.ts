import type { AddCartItemInput, Cart } from "@geekbase-labs/shared-types";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";

import {
  addCartItem,
  getCart,
  mergeGuestCart,
  removeCartItem,
  updateCartItem,
} from "./cart-api";

export const CART_KEY = ["cart"] as const;

// The server refuses a bag this screen no longer matches: it was checked out
// or changed in another tab, or on another device signed in to the account.
export function isStaleCartError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /Cart is empty|Cart item not found/i.test(error.message)
  );
}

export const STALE_CART_MESSAGE =
  "Your bag changed since this page loaded, perhaps in another tab or on another device. We've refreshed it, so please check it before paying.";

// Moves what a guest picked into the account they just signed in to. The bag
// can be read before that finishes, so it is read again after. Never rejects:
// a failed merge must not stop the sign-in.
export async function mergeGuestCartAndRefresh(queryClient: QueryClient): Promise<void> {
  await mergeGuestCart().catch(() => {});
  await queryClient.invalidateQueries({ queryKey: CART_KEY });
}

export function useCart() {
  const queryClient = useQueryClient();

  const cartQuery = useQuery({
    queryKey: CART_KEY,
    queryFn: getCart,
  });

  const setCartData = (cart: Cart) => {
    queryClient.setQueryData(CART_KEY, cart);
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: CART_KEY });

  // The same account can shop on the website meanwhile, so the bag is re-read
  // whenever the app comes back to the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void queryClient.invalidateQueries({ queryKey: CART_KEY });
    });
    return () => subscription.remove();
  }, [queryClient]);

  // A refused change usually means this copy of the bag is out of date, so
  // any failure re-reads it rather than leaving a line the server has dropped.
  const add = useMutation({
    mutationFn: (input: AddCartItemInput) => addCartItem(input),
    onSuccess: setCartData,
    onError: refresh,
  });

  const update = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      updateCartItem(itemId, quantity),
    onSuccess: setCartData,
    onError: refresh,
  });

  const remove = useMutation({
    mutationFn: (itemId: string) => removeCartItem(itemId),
    onSuccess: setCartData,
    onError: refresh,
  });

  const cart = cartQuery.data ?? null;
  const count =
    cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return {
    cart,
    isLoading: cartQuery.isLoading,
    count,
    add,
    updateQuantity: update,
    remove,
    refetch: cartQuery.refetch,
  };
}
