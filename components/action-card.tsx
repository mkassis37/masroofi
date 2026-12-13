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
  variant = "row",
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
  variant?: "row" | "tile";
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
        : variant === "tile"
          ? palette.accentSoft
          : palette.surface;
  const borderColor =
    tone === "primary"
      ? palette.primary
      : tone === "accent"
        ? palette.accent
        : variant === "tile"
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
          minHeight: minHeight ?? (variant === "tile" ? 148 : compact ? 52 : 64),
          flexDirection:
            variant === "tile" ? "column" : isEn ? "row" : "row-reverse",
          alignItems: "center",
          justifyContent: variant === "tile" ? "center" : "flex-start",
          gap: variant === "tile" ? 11 : 10,
          paddingHorizontal: variant === "tile" ? 10 : 15,
          paddingVertical: compact ? 7 : 9,
          borderRadius: variant === "tile" ? 21 : 15,
          borderWidth: variant === "tile" ? 2 : 1.5,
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
          flexShrink: 0,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <IconSymbol
          name={icon}
          size={variant === "tile" ? 38 : compact ? 21 : 23}
          color={palette.dark}
        />
      </View>
      <View
        style={{
          flex: variant === "tile" ? 0 : 1,
          minWidth: 0,
          alignItems:
            variant === "tile" ? "center" : isEn ? "flex-start" : "flex-end",
        }}
      >
        <Text
          numberOfLines={variant === "tile" ? 2 : 1}
          style={{
            color: palette.text,
            fontSize: (compact ? 13 : 15) * fontScale,
            fontWeight: "800",
            textAlign: variant === "tile" ? "center" : isEn ? "left" : "right",
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={variant === "tile" ? 2 : 1}
            style={{
              color: palette.muted,
              fontSize: (compact ? 10 : 11) * fontScale,
              marginTop: 3,
              textAlign: variant === "tile" ? "center" : isEn ? "left" : "right",
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
