import {
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { IconSymbol, type IconSymbolName } from "@/components/ui/icon-symbol";
import { useI18n } from "@/lib/i18n";
import { useThemeContext } from "@/lib/theme-provider";

export type ActionCardTone = "primary" | "neutral" | "accent";

export function ActionCard({
  title,
  subtitle,
  icon,
  onPress,
  accessibilityLabel,
  disabled = false,
  tone = "neutral",
  compact = false,
  minHeight,
  fontScale = 1,
  style,
}: {
  title: string;
  subtitle?: string;
  icon: IconSymbolName;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
  tone?: ActionCardTone;
  compact?: boolean;
  minHeight?: number;
  fontScale?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useThemeContext();
  const { isEn } = useI18n();
  const backgroundColor =
    tone === "primary"
      ? palette.primarySoft
      : tone === "accent"
        ? palette.accentSoft
        : palette.surface;
  const borderColor =
    tone === "primary"
      ? palette.primary
      : tone === "accent"
        ? palette.accent
        : palette.border;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: "100%",
          minHeight: minHeight ?? (compact ? 52 : 64),
          flexDirection: isEn ? "row" : "row-reverse",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          paddingHorizontal: 13,
          paddingVertical: compact ? 7 : 9,
          borderRadius: 15,
          borderWidth: 1,
          borderColor,
          backgroundColor,
          elevation: 1,
          shadowColor: palette.dark,
          shadowOpacity: 0.06,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 2 },
          opacity: disabled ? 0.48 : pressed ? 0.8 : 1,
          transform: pressed && !disabled ? [{ scale: 0.99 }] : undefined,
        },
        style,
      ]}
    >
      <View
        style={{
          width: compact ? 36 : 40,
          height: compact ? 36 : 40,
          flexShrink: 0,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 12,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderColor: palette.border,
        }}
      >
        <IconSymbol name={icon} size={compact ? 19 : 21} color={palette.dark} />
      </View>
      <View
        style={{
          flex: 1,
          minWidth: 0,
          alignItems: isEn ? "flex-start" : "flex-end",
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            color: palette.text,
            fontSize: (compact ? 13 : 15) * fontScale,
            fontWeight: "800",
            textAlign: isEn ? "left" : "right",
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={{
              color: palette.muted,
              fontSize: (compact ? 10 : 11) * fontScale,
              marginTop: 3,
              textAlign: isEn ? "left" : "right",
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <IconSymbol
        name={isEn ? "chevron.right" : "chevron.left"}
        size={19}
        color={palette.muted}
      />
    </Pressable>
  );
}
