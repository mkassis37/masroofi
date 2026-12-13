import type { StyleProp, ViewStyle } from "react-native";
import { ActionCard } from "@/components/action-card";

export function PdfActionButton({
  label,
  subtitle,
  accessibilityLabel,
  onPress,
  disabled = false,
  compact = false,
  variant = "row",
  style,
}: {
  label: string;
  subtitle?: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
  variant?: "row" | "tile";
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <ActionCard
      title={label}
      subtitle={subtitle}
      icon="doc.text.fill"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      tone="primary"
      compact={compact}
      variant={variant}
      style={style}
    />
  );
}
