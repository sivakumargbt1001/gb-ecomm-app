import { useState } from "react";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { INDIAN_STATES, canonicalStateName } from "@geekbase-labs/shared-types";

// Indian states and union territories, picked from a list rather than typed:
// the state decides whether an invoice charges CGST and SGST or IGST. A value
// saved before the picker ("TN") shows as its full name, and one it does not
// recognise is shown as it was typed until a state is chosen.
export function StatePicker({
  value,
  onChange,
  onBlur,
  testID = "state-picker",
  className = "rounded-lg border border-neutral-300 px-4 py-3",
}: {
  value: string | null | undefined;
  onChange: (state: string) => void;
  onBlur?: () => void;
  testID?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const shown = canonicalStateName(value);

  const close = () => {
    setOpen(false);
    onBlur?.();
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={shown ? `State, ${shown}` : "Choose a state"}
        className={className}
        testID={testID}
      >
        <Text className={shown ? "text-neutral-900" : "text-neutral-400"}>
          {shown || "Choose a state"}
        </Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
          <View className="flex-row items-center justify-between border-b border-neutral-200 px-4 py-3">
            <Text className="text-lg font-semibold text-neutral-900">Choose a state</Text>
            <Pressable onPress={close} hitSlop={12} testID={`${testID}-close`}>
              <Text className="font-medium text-neutral-700">Close</Text>
            </Pressable>
          </View>
          <FlatList
            data={INDIAN_STATES}
            keyExtractor={(state) => state.code}
            contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
            renderItem={({ item }) => {
              const selected = item.name === shown;
              return (
                <Pressable
                  onPress={() => {
                    onChange(item.name);
                    close();
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  className={`border-b border-neutral-100 px-4 py-3 ${selected ? "bg-neutral-100" : ""}`}
                  testID={`${testID}-option-${item.code}`}
                >
                  <Text className={selected ? "font-semibold text-neutral-900" : "text-neutral-800"}>
                    {item.name}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </>
  );
}
