import { Image, View } from "react-native";

// The website's sign-in cards; photo credits are kept there.
const LOOKS = [
  { source: require("../../../assets/auth/dress.jpg"), rotate: "-6deg", drop: 0 },
  { source: require("../../../assets/auth/men.jpg"), rotate: "3deg", drop: 4 },
  { source: require("../../../assets/auth/kurti.jpg"), rotate: "-3deg", drop: 0 },
  { source: require("../../../assets/auth/saree.jpg"), rotate: "6deg", drop: 4 },
];

export function FashionCards() {
  return (
    <View
      className="flex-row"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {LOOKS.map(({ source, rotate, drop }, index) => (
        <View
          key={rotate}
          className="rounded-lg bg-white p-0.5"
          style={{ marginLeft: index === 0 ? 0 : -8, transform: [{ translateY: drop }, { rotate }] }}
        >
          <Image source={source} resizeMode="cover" style={{ width: 40, height: 60, borderRadius: 6 }} />
        </View>
      ))}
    </View>
  );
}
