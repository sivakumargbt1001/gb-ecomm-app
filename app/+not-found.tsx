import { Stack } from "expo-router";

import { ProductUnavailable } from "../src/components/catalog/product-unavailable";

// Any link the app has no screen for (an old notification, a mistyped deep
// link): the same page a removed product shows, with what is trending.
export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: "" }} />
      <ProductUnavailable kind="page" />
    </>
  );
}
