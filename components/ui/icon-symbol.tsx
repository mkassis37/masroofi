import Svg, { Path } from "react-native-svg";
import type { StyleProp, ViewStyle } from "react-native";

const ICON_PATHS = {
  "house.fill": "M12 3 2.5 10.6h2.1V21h5.8v-6.3h3.2V21h5.8V10.6h2.1L12 3Z",
  "paperplane.fill": "M21.5 2.5 14 22l-4.1-8.1L2 9.8l19.5-7.3ZM11.1 13.9l2.2 4.4 5.1-13.2-13.2 4.9 4.4 2.2 6.1-6.1-4.6 7.8Z",
  "chevron.left.forwardslash.chevron.right": "M8.2 5.5 2.5 12l5.7 6.5 1.5-1.3L5.1 12l4.6-5.2-1.5-1.3Zm7.6 0-1.5 1.3 4.6 5.2-4.6 5.2 1.5 1.3 5.7-6.5-5.7-6.5ZM13.8 4l-4.4 16h2.1l4.4-16h-2.1Z",
  "chevron.right": "M9 5.5 15.5 12 9 18.5 7.6 17l5-5-5-5L9 5.5Z",
  "chevron.left": "M15 5.5 8.5 12l6.5 6.5 1.4-1.5-5-5 5-5L15 5.5Z",
  "receipt.fill": "M5 2.5 7 4l2-1.5L12 4l3-1.5L17 4l2-1.5V22l-2-1.5-2 1.5-3-1.5-3 1.5-2-1.5L5 22V2.5ZM8 8v1.8h8V8H8Zm0 4v1.8h8V12H8Zm0 4v1.8h5V16H8Z",
  "chart.bar.fill": "M3 3h2v18H3V3Zm4 10h3v8H7v-8Zm5-6h3v14h-3V7Zm5 3h3v11h-3V10Z",
  "gearshape.fill": "M19.4 13a7.8 7.8 0 0 0 0-2l2-1.5-2-3.5-2.4 1a7.8 7.8 0 0 0-1.7-1L15 3h-4l-.4 2.6a7.8 7.8 0 0 0-1.7 1l-2.4-1-2 3.5 2 1.5a7.8 7.8 0 0 0 0 2l-2 1.5 2 3.5 2.4-1a7.8 7.8 0 0 0 1.7 1L11 20h4l.4-2.6a7.8 7.8 0 0 0 1.7-1l2.4 1 2-3.5-2.1-1.9ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z",
  "building.columns.fill": "M3 21h18v-2H3v2Zm2-4h2V9H5v8Zm4 0h2V9H9v8Zm4 0h2V9h-2v8Zm4 0h2V9h-2v8ZM3 7l9-4 9 4v1H3V7Z",
  "paintpalette.fill": "M12 3a9 9 0 1 0 0 18h1.3a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5ZM7.5 12a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Zm3-4a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Zm4 0a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Zm3 4a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8Z",
  "dollarsign.circle.fill": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15.8V19h-2v-1.2a5.8 5.8 0 0 1-3.5-1.7l1.4-1.5a4.2 4.2 0 0 0 2.6 1.2c1.1 0 1.7-.4 1.7-1.1s-.5-1-1.8-1.4c-2-.6-3.4-1.4-3.4-3.4 0-1.6 1.1-2.8 3-3.1V5h2v1.8a5 5 0 0 1 2.9 1.4l-1.4 1.5a3.8 3.8 0 0 0-2.4-.9c-1 0-1.5.4-1.5 1s.5.9 1.9 1.3c2.1.6 3.4 1.4 3.4 3.5 0 1.6-1.1 2.9-2.9 3.2Z",
  "lock.shield.fill": "M12 2 4 5v6c0 5.1 3.4 9.8 8 11 4.6-1.2 8-5.9 8-11V5l-8-3Zm4 14h-8v-5h1V9a3 3 0 0 1 6 0v2h1v5Zm-5-5h2V9a1 1 0 0 0-2 0v2Z",
  "arrowshape.turn.up.forward.fill": "M14 3 22 11l-8 8v-5c-4.3 0-7.3 1.1-10 4 1-6.4 4-10 10-10V3Z",
  "person.crop.circle": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4a3.2 3.2 0 1 1 0 6.4A3.2 3.2 0 0 1 12 6Zm0 13a7 7 0 0 1-5.7-2.9c.3-1.8 3.8-2.8 5.7-2.8s5.4 1 5.7 2.8A7 7 0 0 1 12 19Z",
  "tag.fill": "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3.4 13.4a2 2 0 0 1-.6-1.4V5a2 2 0 0 1 2-2h7a2 2 0 0 1 1.4.6l7.4 7a2 2 0 0 1 0 2.8ZM7.5 8A1.5 1.5 0 1 0 7.5 5a1.5 1.5 0 0 0 0 3Z",
  "info.circle.fill": "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-6h2v6Zm-1-8.2a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Z",
  "doc.text.fill": "M6 2h8l5 5v15H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 1.5V8h4.5L13 3.5ZM8 11v1.5h8V11H8Zm0 3v1.5h8V14H8Zm0 3v1.5h6V17H8Z",
  "plus": "M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4Z",
  "arrow.left.arrow.right": "M16 4 21 9l-5 5-1.4-1.4L17.2 10H5V8h12.2l-2.6-2.6L16 4ZM8 20l-5-5 5-5 1.4 1.4L6.8 14H19v2H6.8l2.6 2.6L8 20Z",
} as const;

export type IconSymbolName = keyof typeof ICON_PATHS;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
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
