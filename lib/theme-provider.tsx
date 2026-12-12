import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, View, useColorScheme as useSystemColorScheme } from "react-native";
import { colorScheme as nativewindColorScheme, vars } from "nativewind";
import { SchemeColors, type ColorScheme } from "@/constants/theme";
import { useAppPreferences, type PaletteId } from "@/lib/app-preferences";
import { resolveAppPalette, type AppPalette } from "@/lib/app-palettes";
import { setActiveAppPalette } from "@/lib/palette-styles";

type ThemeContextValue = {
  colorScheme: ColorScheme;
  paletteId: PaletteId;
  palette: AppPalette;
  setColorScheme: (scheme: ColorScheme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useSystemColorScheme() ?? "light";
  const { paletteId } = useAppPreferences();
  const [colorScheme, setColorSchemeState] = useState<ColorScheme>(systemScheme);
  const palette = useMemo(() => resolveAppPalette(paletteId, colorScheme), [paletteId, colorScheme]);
  setActiveAppPalette(palette);

  const applyScheme = useCallback((scheme: ColorScheme, selected: AppPalette) => {
    nativewindColorScheme.set(scheme);
    Appearance.setColorScheme?.(scheme);
    if (typeof document !== "undefined") {
      const root = document.documentElement;
      root.dataset.theme = scheme;
      root.dataset.palette = selected.id;
      root.classList.toggle("dark", scheme === "dark");
      const values = {
        ...SchemeColors[scheme],
        primary: selected.primary,
        background: selected.background,
        surface: selected.surface,
        foreground: selected.text,
        muted: selected.muted,
        border: selected.border,
        success: selected.success,
        warning: selected.accent,
        error: selected.danger,
      };
      Object.entries(values).forEach(([token, value]) => {
        root.style.setProperty(`--color-${token}`, value);
      });
    }
  }, []);

  const setColorScheme = useCallback((scheme: ColorScheme) => {
    setColorSchemeState(scheme);
  }, []);

  useEffect(() => {
    applyScheme(colorScheme, palette);
  }, [applyScheme, colorScheme, palette]);

  const themeVariables = useMemo(
    () =>
      vars({
        "color-primary": palette.primary,
        "color-background": palette.background,
        "color-surface": palette.surface,
        "color-foreground": palette.text,
        "color-muted": palette.muted,
        "color-border": palette.border,
        "color-success": palette.success,
        "color-warning": palette.accent,
        "color-error": palette.danger,
      }),
    [palette],
  );

  const value = useMemo(
    () => ({ colorScheme, paletteId, palette, setColorScheme }),
    [colorScheme, paletteId, palette, setColorScheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, themeVariables]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useThemeContext must be used within ThemeProvider");
  return ctx;
}
