import { BottomTabBarButtonProps } from "@react-navigation/bottom-tabs";
import { PlatformPressable } from "@react-navigation/elements";
import { Platform } from "react-native";
import { nativeBridge } from "@/lib/native-bridge";

export function HapticTab(props: BottomTabBarButtonProps) {
  return <PlatformPressable {...props} onPress={(event) => {
    if (Platform.OS === "android") void nativeBridge.vibrate(8).catch(() => undefined);
    props.onPress?.(event);
  }} />;
}
