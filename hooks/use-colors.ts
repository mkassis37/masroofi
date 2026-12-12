import type { ColorScheme, ThemeColorPalette } from "@/constants/theme";
import { Colors } from "@/constants/theme";
import { useThemeContext } from "@/lib/theme-provider";

/** Returns the active palette while preserving the existing light/dark API. */
export function useColors(colorSchemeOverride?: ColorScheme): ThemeColorPalette {
  const { colorScheme, palette } = useThemeContext();
  const scheme = colorSchemeOverride ?? colorScheme;
  return {
    ...Colors[scheme],
    primary: palette.primary,
    background: palette.background,
    surface: palette.surface,
    foreground: palette.text,
    muted: palette.muted,
    border: palette.border,
    success: palette.success,
    warning: palette.accent,
    error: palette.danger,
    text: palette.text,
    tint: palette.primary,
    icon: palette.muted,
    tabIconDefault: palette.muted,
    tabIconSelected: palette.primary,
  };
}
