import type { ComponentProps } from "react";
import { cssInterop } from "nativewind";
import { KeyboardAwareScrollView as BaseKeyboardAwareScrollView } from "react-native-keyboard-controller";

// Android draws edge to edge (Expo SDK 57), so the window no longer shrinks
// for the keyboard and a plain ScrollView leaves the field being typed in
// under it. This one scrolls the focused input above the keyboard on both
// platforms. Use it for every screen with a text field.
cssInterop(BaseKeyboardAwareScrollView, { className: "style" });

// Room kept between the focused field and the keyboard, so the label or error
// under it stays readable too.
export const KEYBOARD_BOTTOM_OFFSET = 32;

export function KeyboardAwareScrollView(props: ComponentProps<typeof BaseKeyboardAwareScrollView>) {
  return (
    <BaseKeyboardAwareScrollView
      bottomOffset={KEYBOARD_BOTTOM_OFFSET}
      keyboardShouldPersistTaps="handled"
      {...props}
    />
  );
}
