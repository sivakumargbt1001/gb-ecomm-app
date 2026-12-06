import { Text, View } from "react-native";
import {
  RATING_BREAKDOWN_ORDER,
  ratingShare,
  type ReviewSummary,
} from "@geekbase-labs/shared-types";

// Five bars, 5★ first: how the product's reviews split by star. Each bar's
// width is that star's share of every review, so the bars read against each
// other rather than against some fixed scale. Renders nothing for a product
// nobody has reviewed — five empty bars say less than no bars.
// Green for the good ones down to red for the poor, as Myntra draws it, so the
// shape of the bars reads before the numbers do.
const STAR_COLOURS: Record<number, string> = {
  5: "#059669",
  4: "#10b981",
  3: "#fbbf24",
  2: "#f97316",
  1: "#ef4444",
};

export function RatingBreakdown({ summary }: { summary: ReviewSummary }) {
  if (summary.count === 0) return null;

  return (
    <View testID="rating-breakdown" accessibilityLabel="Ratings by star" className="gap-1.5">
      {RATING_BREAKDOWN_ORDER.map((star) => {
        const count = summary.breakdown[star];
        const share = ratingShare(summary, star);
        return (
          <View
            key={star}
            testID={`rating-breakdown-${star}`}
            accessibilityLabel={`${star} star${star === 1 ? "" : "s"}: ${count}`}
            className="flex-row items-center gap-2"
          >
            <Text className="w-10 text-sm text-neutral-500">{star} ★</Text>
            <View className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200">
              <View
                className="h-full rounded-full"
                style={{ width: `${share}%`, backgroundColor: STAR_COLOURS[star] ?? "#171717" }}
              />
            </View>
            <Text className="w-10 text-right text-sm text-neutral-500">{count}</Text>
          </View>
        );
      })}
    </View>
  );
}
