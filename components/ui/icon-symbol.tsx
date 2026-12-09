import Svg, { Path } from "react-native-svg";
import type { StyleProp, ViewStyle } from "react-native";

const ICON_PATHS = {
  "house.fill": "M12 3 2.5 10.6h2.1V21h5.8v-6.3h3.2V21h5.8V10.6h2.1L12 3Z",
  "paperplane.fill": "M21.5 2.5 14 22l-4.1-8.1L2 9.8l19.5-7.3ZM11.1 13.9l2.2 4.4 5.1-13.2-13.2 4.9 4.4 2.2 6.1-6.1-4.6 7.8Z",
  "chevron.left.forwardslash.chevron.right": "M8.2 5.5 2.5 12l5.7 6.5 1.5-1.3L5.1 12l4.6-5.2-1.5-1.3Zm7.6 0-1.5 1.3 4.6 5.2-4.6 5.2 1.5 1.3 5.7-6.5-5.7-6.5ZM13.8 4l-4.4 16h2.1l4.4-16h-2.1Z",
  "chevron.right": "M9 5.5 15.5 12 9 18.5 7.6 17l5-5-5-5L9 5.5Z",
  "receipt.fill": "M5 2.5 7 4l2-1.5L12 4l3-1.5L17 4l2-1.5V22l-2-1.5-2 1.5-3-1.5-3 1.5-2-1.5L5 22V2.5ZM8 8v1.8h8V8H8Zm0 4v1.8h8V12H8Zm0 4v1.8h5V16H8Z",
  "chart.bar.fill": "M3 3h2v18H3V3Zm4 10h3v8H7v-8Zm5-6h3v14h-3V7Zm5 3h3v11h-3V10Z",
  "gearshape.fill": "M19.4 13a7.8 7.8 0 0 0 0-2l2-1.5-2-3.5-2.4 1a7.8 7.8 0 0 0-1.7-1L15 3h-4l-.4 2.6a7.8 7.8 0 0 0-1.7 1l-2.4-1-2 3.5 2 1.5a7.8 7.8 0 0 0 0 2l-2 1.5 2 3.5 2.4-1a7.8 7.8 0 0 0 1.7 1L11 20h4l.4-2.6a7.8 7.8 0 0 0 1.7-1l2.4 1 2-3.5-2.1-1.9ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z",
} as const;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: keyof typeof ICON_PATHS;
  size?: number;
  color: string;
  weight?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Path d={ICON_PATHS[name]} fill={color} />
    </Svg>
  );
}
