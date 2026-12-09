import { useEffect, useState } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useReducedMotion } from "react-native-reanimated";

// A paper plane crossing the button, over and over, while a code is sent.
function FlyingPlane() {
  const still = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1100,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [progress, still]);

  const flight = {
    opacity: progress.interpolate({ inputRange: [0, 0.35, 0.6, 1], outputRange: [0, 1, 1, 0] }),
    transform: [
      { translateX: progress.interpolate({ inputRange: [0, 0.35, 0.6, 1], outputRange: [-28, 0, 0, 28] }) },
      { translateY: progress.interpolate({ inputRange: [0, 0.35, 0.6, 1], outputRange: [8, 0, 0, -12] }) },
    ],
  };

  return (
    <View className="h-5 w-9 items-center overflow-hidden">
      <Animated.View style={still ? undefined : flight}>
        <Ionicons name="paper-plane-outline" size={20} color="#FFFFFF" />
      </Animated.View>
    </View>
  );
}

// The main button of an account form. While it works it keeps its colour and
// moves, so a slow network never reads as a frozen screen.
export function SubmitButton({
  label,
  pending,
  pendingLabel,
  motion = "spin",
  disabled = false,
  onPress,
  testID,
}: {
  label: string;
  pending: boolean;
  pendingLabel: string;
  motion?: "send" | "spin";
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={pending || disabled}
      accessibilityRole="button"
      accessibilityState={{ busy: pending, disabled: pending || disabled }}
      className={`items-center rounded-lg bg-orange-500 py-4 ${disabled && !pending ? "opacity-50" : ""}`}
      testID={testID}
    >
      <View className="flex-row items-center justify-center gap-3">
        {pending ? motion === "send" ? <FlyingPlane /> : <ActivityIndicator size={20} color="#FFFFFF" /> : null}
        <Text className="text-base font-semibold text-white">{pending ? pendingLabel : label}</Text>
      </View>
    </Pressable>
  );
}
