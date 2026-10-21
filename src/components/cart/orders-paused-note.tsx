import { Text } from "react-native";
import { ORDERS_PAUSED_MESSAGE } from "@geekbase-labs/shared-types";

// Shown in place of an ordering action while the admin has orders switched off.
export function OrdersPausedNote({ className = "" }: { className?: string }) {
  return (
    <Text
      testID="orders-paused"
      accessibilityRole="text"
      className={`text-sm font-medium text-neutral-600 ${className}`}
    >
      {ORDERS_PAUSED_MESSAGE}
    </Text>
  );
}
