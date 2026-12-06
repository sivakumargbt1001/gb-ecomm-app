import { useState } from "react";
import { Pressable, Text } from "react-native";

// A long description shows a few lines and a "Read more" link, so the page
// stays scannable; a short one is shown whole with no link at all.
export const COLLAPSED_LINES = 4;
export const COLLAPSE_OVER_CHARS = 180;

export function isLongText(text: string): boolean {
  return text.length > COLLAPSE_OVER_CHARS || text.split("\n").length > COLLAPSED_LINES;
}

export function ExpandableText({ text, testID }: { text: string; testID?: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = isLongText(text);

  return (
    <>
      <Text
        testID={testID}
        numberOfLines={long && !expanded ? COLLAPSED_LINES : undefined}
        className="text-sm leading-5 text-neutral-600"
      >
        {text}
      </Text>
      {long ? (
        <Pressable
          testID={testID ? `${testID}-toggle` : undefined}
          onPress={() => setExpanded((open) => !open)}
          hitSlop={8}
          accessibilityRole="button"
          className="self-start"
        >
          <Text className="text-sm font-semibold text-orange-600">
            {expanded ? "Show less" : "Read more"}
          </Text>
        </Pressable>
      ) : null}
    </>
  );
}
