import { Image, View } from "react-native";
import { useI18n } from "@/lib/i18n";

export function StartupSplash() {
  const { isEn } = useI18n();
  return (
    <View
      accessibilityLabel={isEn ? "Loading Masroofi" : "جارٍ تحميل مصروفي"}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#F5EBDD",
      }}
    >
      <Image
        source={require("../assets/images/masroofi-welcome.webp")}
        resizeMode="contain"
        style={{ width: "100%", height: "100%" }}
      />
    </View>
  );
}
