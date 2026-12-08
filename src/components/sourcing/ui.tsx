import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";

export function Stars({ rating }: { rating: number | null }) {
  if (rating === null) return <Text className="text-neutral-400">—</Text>;
  return (
    <Text accessibilityLabel={`${rating} out of 5`} className="text-amber-500">
      {"★".repeat(rating)}
      <Text className="text-neutral-300">{"★".repeat(5 - rating)}</Text>
    </Text>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  disabled,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: disabled ?? false }}
      disabled={disabled}
      onPress={onPress}
      className={`rounded-full border px-3 py-1.5 ${
        selected ? "border-orange-500 bg-orange-50" : "border-neutral-300 bg-white"
      } ${disabled ? "opacity-40" : ""}`}
    >
      <Text className={selected ? "text-sm font-semibold text-orange-700" : "text-sm text-neutral-700"}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View className="gap-1">
      <Text className="text-sm text-neutral-700">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#a3a3a3"
        {...input}
        className="rounded-lg border border-neutral-300 bg-white px-4 py-3 text-base text-neutral-900"
      />
    </View>
  );
}

export function Button({
  label,
  onPress,
  disabled,
  variant = "primary",
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
  testID?: string;
}) {
  const styles = {
    primary: "bg-orange-500",
    secondary: "border border-neutral-300 bg-white",
    danger: "bg-red-600",
  }[variant];
  const text = variant === "secondary" ? "text-neutral-800" : "text-white";
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={`items-center rounded-lg px-4 py-3 ${styles} ${disabled ? "opacity-50" : ""}`}
    >
      <Text className={`font-semibold ${text}`}>{label}</Text>
    </Pressable>
  );
}
