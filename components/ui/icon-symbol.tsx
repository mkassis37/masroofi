import { Text, type TextStyle, type StyleProp } from "react-native";

const ICONS = {
  "house.fill": "⌂",
  "paperplane.fill": "➤",
  "chevron.left.forwardslash.chevron.right": "</>",
  "chevron.right": "›",
  "receipt.fill": "▤",
  "chart.bar.fill": "▥",
  "gearshape.fill": "⚙",
} as const;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: keyof typeof ICONS;
  size?: number;
  color: string;
  weight?: string;
  style?: StyleProp<TextStyle>;
}) {
  return <Text style={[{ fontSize: size, color, textAlign: "center" }, style]}>{ICONS[name]}</Text>;
}
