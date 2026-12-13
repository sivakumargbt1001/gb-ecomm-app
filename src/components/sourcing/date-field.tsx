import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from "@react-native-community/datetimepicker";

// A calendar date ("2026-12-31") from a picker, never typed: a typed date can
// be half-finished or impossible, and the field only ever holds a real one.
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Local midnight of an ISO date, so the picker opens on that day everywhere.
export function fromIsoDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

export function DateField({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  initialDate,
  placeholder = "Pick a date",
  testID,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  minimumDate?: string;
  maximumDate?: string;
  // Where an empty picker opens: a date of birth should not open on today.
  initialDate?: string;
  placeholder?: string;
  testID?: string;
}) {
  const [showInline, setShowInline] = useState(false);
  const opensOn = value || initialDate || minimumDate;
  const initial = opensOn ? fromIsoDate(opensOn) : new Date();
  const minimum = minimumDate ? fromIsoDate(minimumDate) : undefined;
  const maximum = maximumDate ? fromIsoDate(maximumDate) : undefined;

  const picked = (event: DateTimePickerEvent, date?: Date) => {
    if (event.type === "set" && date) onChange(toIsoDate(date));
  };

  const open = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({ value: initial, mode: "date", minimumDate: minimum, maximumDate: maximum, onChange: picked });
    } else {
      setShowInline((shown) => !shown);
    }
  };

  return (
    <View className="gap-1">
      <Text className="text-sm text-neutral-700">{label}</Text>
      <View className="flex-row items-center gap-2">
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={open}
          className="flex-1 rounded-lg border border-neutral-300 bg-white px-4 py-3"
        >
          <Text className={value ? "text-base text-neutral-900" : "text-base text-neutral-400"}>{value || placeholder}</Text>
        </Pressable>
        {value ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} onPress={() => onChange("")} className="px-2 py-3">
            <Text className="text-sm font-semibold text-neutral-600">Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {Platform.OS === "ios" && showInline ? (
        <DateTimePicker
          value={initial}
          mode="date"
          display="inline"
          minimumDate={minimum}
          maximumDate={maximum}
          onChange={(event, date) => {
            picked(event, date);
            setShowInline(false);
          }}
        />
      ) : null}
    </View>
  );
}
