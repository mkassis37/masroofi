import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeContext } from "@/lib/theme-provider";

export function PdfActionButton({
  label,
  subtitle,
  accessibilityLabel,
  onPress,
  disabled = false,
  compact = false,
  style,
}: {
  label: string;
  subtitle?: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useThemeContext();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: compact ? 48 : 58,
          flex: compact ? 1 : undefined,
          width: compact ? undefined : "100%",
          flexDirection: "row-reverse",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 15,
          borderWidth: 1,
          borderColor: palette.primary,
          backgroundColor: palette.primarySoft,
          opacity: disabled ? 0.48 : pressed ? 0.72 : 1,
        },
        style,
      ]}
    >
      <IconSymbol name="doc.text.fill" size={20} color={palette.dark} />
      <View style={{ alignItems: "flex-end", flexShrink: 1 }}>
        <Text numberOfLines={1} style={{ color: palette.text, fontSize: 14, fontWeight: "800" }}>{label}</Text>
        {subtitle ? <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 10, marginTop: 2 }}>{subtitle}</Text> : null}
      </View>
      <Text style={{ color: palette.dark, fontSize: 10, fontWeight: "900" }}>PDF</Text>
    </Pressable>
  );
}
