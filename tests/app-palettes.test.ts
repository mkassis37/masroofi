import { describe, expect, it } from "vitest";
import {
  APP_PALETTES,
  DEFAULT_PALETTE_ID,
  normalizePaletteId,
  resolveAppPalette,
  themedColor,
} from "../lib/app-palettes";
import { setActiveAppPalette, withAppPalette } from "../lib/palette-styles";

describe("application color palettes", () => {
  it("provides the official Masroofi identity and eleven additional sets", () => {
    expect(APP_PALETTES).toHaveLength(12);
    expect(DEFAULT_PALETTE_ID).toBe("masroofi");
    expect(APP_PALETTES[0]).toMatchObject({
      dark: "#075E59",
      primary: "#0F9B8E",
      accent: "#D5A63B",
      background: "#F5EBDD",
      surface: "#FFFFFF",
    });
    for (const palette of APP_PALETTES) {
      expect(palette.id).toBeTruthy();
      for (const color of [palette.dark, palette.primary, palette.accent, palette.background, palette.surface]) {
        expect(color).toMatch(/^#[0-9A-F]{6}$/i);
      }
    }
    expect(APP_PALETTES.slice(1).map(({ dark, primary, accent, background, surface }) =>
      [dark, primary, accent, background, surface],
    )).toEqual([
      ["#174C78", "#399DD0", "#A9D9EE", "#EAF6FC", "#FFFFFF"],
      ["#513477", "#8061AD", "#BDA9DA", "#F0EAF8", "#FFFFFF"],
      ["#8C405C", "#C97891", "#E8B7C6", "#FFF0F3", "#D5AA55"],
      ["#205B4A", "#3C9877", "#9DD7BE", "#E8F5ED", "#FFFFFF"],
      ["#702D3B", "#A64D59", "#D9A0A2", "#F7EDE6", "#FFFFFF"],
      ["#A94F26", "#DF8048", "#F4B98C", "#FFF0E2", "#FFFFFF"],
      ["#123B52", "#176B78", "#5BA6A8", "#E4F0EF", "#FFFFFF"],
      ["#66501B", "#A98728", "#E4C45C", "#FFF5D8", "#FFFFFF"],
      ["#35424A", "#647984", "#36AFA9", "#E8F1F2", "#FFFFFF"],
      ["#46513A", "#78845A", "#B9B995", "#F1EBDD", "#FFFFFF"],
      ["#172E69", "#3155A0", "#D5AD4F", "#E9EDF7", "#FFFFFF"],
    ]);
  });

  it("falls back safely for unknown or legacy stored values", () => {
    expect(normalizePaletteId(null)).toBe(DEFAULT_PALETTE_ID);
    expect(normalizePaletteId("legacy-theme-name")).toBe(DEFAULT_PALETTE_ID);
    expect(normalizePaletteId("royal")).toBe("royal");
  });

  it("keeps backgrounds and text legible while mapping the app's old brand colors", () => {
    const palette = resolveAppPalette("sky");
    expect(themedColor("#0F9B8E", palette)).toBe(palette.primary);
    expect(themedColor("#17212B", palette)).toBe(palette.text);
    expect(themedColor("#FFFFFF", palette)).toBe(palette.surface);
    expect(resolveAppPalette("masroofi", "dark").text).toBe("#F7F4EC");
  });

  it("recolors existing screen styles immediately when a palette changes", () => {
    const styles = withAppPalette({
      card: { backgroundColor: "#E4EEE8", borderColor: "#0F9B8E" },
      title: { color: "#17212B" },
    });
    for (const option of APP_PALETTES) {
      const palette = resolveAppPalette(option.id);
      setActiveAppPalette(palette);
      expect(styles.card.backgroundColor).toBe(palette.primarySoft);
      expect(styles.card.borderColor).toBe(palette.primary);
      expect(styles.title.color).toBe(palette.text);
    }
    setActiveAppPalette(resolveAppPalette(DEFAULT_PALETTE_ID));
  });
});
