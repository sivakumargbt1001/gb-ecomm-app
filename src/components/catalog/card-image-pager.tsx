import { useEffect, useRef, useState } from "react";
import {
  Image,
  ScrollView,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import type { ProductImage } from "@geekbase-labs/shared-types";

// A listing card's photos, swiped sideways a page at a time, with a dot per
// photo. Controlled: the card's arrows set `index` and a swipe reports the
// page it lands on, so both stay in step. A tap still opens the product,
// because the scroll view only claims the touch once it moves sideways.
export function CardImagePager({
  images,
  index,
  onIndexChange,
}: {
  images: ProductImage[];
  index: number;
  onIndexChange: (index: number) => void;
}) {
  const pager = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (width > 0) pager.current?.scrollTo({ x: index * width, animated: true });
  }, [index, width]);

  if (images.length === 0) {
    return (
      <View className="h-full w-full items-center justify-center">
        <Text className="text-xs text-neutral-400">No image</Text>
      </View>
    );
  }

  const onSettle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const page = Math.round(e.nativeEvent.contentOffset.x / width);
    if (page !== index) onIndexChange(Math.max(0, Math.min(images.length - 1, page)));
  };

  return (
    <View className="h-full w-full" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={pager}
        testID="card-image-pager"
        horizontal
        pagingEnabled
        scrollEnabled={images.length > 1}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onSettle}
      >
        {images.map((img) => (
          <Image
            key={img.id}
            testID="card-image"
            source={{ uri: img.url }}
            style={{ width: width || 1, height: "100%" }}
            resizeMode="cover"
            accessibilityLabel={img.alt ?? undefined}
          />
        ))}
      </ScrollView>
      {images.length > 1 ? (
        <View
          pointerEvents="none"
          className="absolute bottom-2 left-0 right-0 flex-row justify-center gap-1"
        >
          {images.map((img, i) => (
            <View
              key={img.id}
              className={`h-1.5 rounded-full bg-white ${i === index ? "w-3" : "w-1.5 opacity-60"}`}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
