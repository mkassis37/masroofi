import type { ColorScheme } from "@/constants/theme";

export type PaletteId =
  | "masroofi"
  | "sky"
  | "lavender"
  | "rose"
  | "mint"
  | "burgundy"
  | "peach"
  | "petrol"
  | "mustard"
  | "gray-teal"
  | "olive"
  | "royal";

export type PaletteDefinition = {
  id: PaletteId;
  nameAr: string;
  nameEn: string;
  dark: string;
  primary: string;
  accent: string;
  background: string;
  surface: string;
};

export type AppPalette = PaletteDefinition & {
  text: string;
  muted: string;
  border: string;
  surfaceSoft: string;
  primarySoft: string;
  accentSoft: string;
  success: string;
  danger: string;
};

export const DEFAULT_PALETTE_ID: PaletteId = "masroofi";

export const APP_PALETTES: PaletteDefinition[] = [
  { id: "masroofi", nameAr: "مصروفي · التركوازي والذهبي", nameEn: "Masroofi · Turquoise & Gold", dark: "#075E59", primary: "#0F9B8E", accent: "#D5A63B", background: "#F5EBDD", surface: "#FFFFFF" },
  { id: "sky", nameAr: "الأزرق السماوي والأبيض", nameEn: "Sky Blue & White", dark: "#174C78", primary: "#399DD0", accent: "#A9D9EE", background: "#EAF6FC", surface: "#FFFFFF" },
  { id: "lavender", nameAr: "البنفسجي واللافندر", nameEn: "Purple & Lavender", dark: "#513477", primary: "#8061AD", accent: "#BDA9DA", background: "#F0EAF8", surface: "#FFFFFF" },
  { id: "rose", nameAr: "الوردي والذهبي", nameEn: "Rose & Gold", dark: "#8C405C", primary: "#C97891", accent: "#E8B7C6", background: "#FFF0F3", surface: "#D5AA55" },
  { id: "mint", nameAr: "الأخضر والنعناعي", nameEn: "Green & Mint", dark: "#205B4A", primary: "#3C9877", accent: "#9DD7BE", background: "#E8F5ED", surface: "#FFFFFF" },
  { id: "burgundy", nameAr: "الأحمر العنابي والكريمي", nameEn: "Burgundy & Cream", dark: "#702D3B", primary: "#A64D59", accent: "#D9A0A2", background: "#F7EDE6", surface: "#FFFFFF" },
  { id: "peach", nameAr: "البرتقالي والمشمشي", nameEn: "Orange & Peach", dark: "#A94F26", primary: "#DF8048", accent: "#F4B98C", background: "#FFF0E2", surface: "#FFFFFF" },
  { id: "petrol", nameAr: "الأزرق والبترولي", nameEn: "Blue & Petrol", dark: "#123B52", primary: "#176B78", accent: "#5BA6A8", background: "#E4F0EF", surface: "#FFFFFF" },
  { id: "mustard", nameAr: "الأصفر والخردلي", nameEn: "Yellow & Mustard", dark: "#66501B", primary: "#A98728", accent: "#E4C45C", background: "#FFF5D8", surface: "#FFFFFF" },
  { id: "gray-teal", nameAr: "الرمادي والفيروزي", nameEn: "Gray & Teal", dark: "#35424A", primary: "#647984", accent: "#36AFA9", background: "#E8F1F2", surface: "#FFFFFF" },
  { id: "olive", nameAr: "الأخضر الزيتوني والبيج", nameEn: "Olive & Beige", dark: "#46513A", primary: "#78845A", accent: "#B9B995", background: "#F1EBDD", surface: "#FFFFFF" },
  { id: "royal", nameAr: "الأزرق الملكي والذهبي", nameEn: "Royal Blue & Gold", dark: "#172E69", primary: "#3155A0", accent: "#D5AD4F", background: "#E9EDF7", surface: "#FFFFFF" },
];

function blend(foreground: string, background: string, amount: number) {
  const a = foreground.match(/[\da-f]{2}/gi)?.map((part) => parseInt(part, 16)) ?? [0, 0, 0];
  const b = background.match(/[\da-f]{2}/gi)?.map((part) => parseInt(part, 16)) ?? [255, 255, 255];
  return `#${a.map((value, index) => Math.round(value * amount + (b[index] ?? 0) * (1 - amount)).toString(16).padStart(2, "0")).join("")}`;
}

export function normalizePaletteId(value: unknown): PaletteId {
  return APP_PALETTES.some((palette) => palette.id === value)
    ? value as PaletteId
    : DEFAULT_PALETTE_ID;
}

export function resolveAppPalette(id: unknown, scheme: ColorScheme = "light"): AppPalette {
  const definition = APP_PALETTES.find((palette) => palette.id === normalizePaletteId(id)) ?? APP_PALETTES[0]!;
  if (scheme === "dark") {
    const background = "#172321";
    const surface = "#22312E";
    return {
      ...definition,
      background,
      surface,
      text: "#F7F4EC",
      muted: "#BBC6C0",
      border: "#40534D",
      surfaceSoft: "#293A35",
      primarySoft: blend(definition.primary, background, 0.34),
      accentSoft: blend(definition.accent, background, 0.27),
      success: definition.dark,
      danger: "#E58B82",
    };
  }
  const text = "#222B29";
  return {
    ...definition,
    text,
    muted: blend(text, definition.background, 0.55),
    border: blend(definition.dark, definition.background, 0.16),
    surfaceSoft: blend(definition.background, definition.surface, 0.68),
    primarySoft: blend(definition.primary, definition.background, 0.12),
    accentSoft: blend(definition.accent, definition.background, 0.13),
    success: definition.dark,
    danger: "#A83232",
  };
}

export function themedColor(hex: string, palette: AppPalette): string {
  const value = hex.toLowerCase();
  if (["#0f9b8e", "#08796f"].includes(value)) return palette.primary;
  if (["#075e59", "#15584f", "#164e46", "#0f6e66", "#3d4741", "#8a5b00", "#8a4b08"].includes(value)) return palette.dark;
  if (["#d5a63b", "#d5ad4f", "#c88a16", "#f2c66d"].includes(value)) return palette.accent;
  if (["#d95d55", "#a83232", "#ef4444", "#f87171"].includes(value)) return palette.danger;
  if (["#ffffff", "#fff", "#fbf8f1", "#f8f7f2", "#f6f8fb"].includes(value)) return palette.surface;
  if (["#fbf7ec", "#f5ebdd", "#fff9ef"].includes(value)) return palette.background;
  if (["#e4eee8", "#e1f5f1", "#d7f1ed", "#e6f0ec", "#e8f5ed", "#dceeff", "#d7e9f6", "#e7e0d2", "#e1f5f1"].includes(value)) return palette.primarySoft;
  if (["#f5ebd3", "#fff7e6", "#fff4e5", "#f2d08a", "#e8b7c6"].includes(value)) return palette.accentSoft;
  if (["#17212b", "#252b27", "#25302a", "#28352e", "#303a34", "#17324d", "#17365d", "#174e83", "#163a5c", "#315f88", "#59635d", "#48534d", "#36413b"].includes(value)) return palette.text;
  if (["#667085", "#68756f", "#5d665f", "#646d66", "#606961", "#737b74", "#98a2b3", "#475467", "#426789", "#347d76", "#58645d", "#7b6a45"].includes(value)) return palette.muted;
  if (["#e8e0d2", "#e7dfd1", "#dde5ee", "#e1e7ef", "#f0f3f6", "#f0f2f5", "#f1eee5", "#eef1f5", "#caddd3", "#b9d9f7", "#9ad8ce", "#c5d0dc", "#cedbd2", "#eee9df"].includes(value)) return palette.border;
  if (["#f2efe7", "#f3efe5", "#f0ebdd", "#f6f3eb", "#e8edf3", "#f2f7fa", "#eef2ec", "#ece7db"].includes(value)) return palette.surfaceSoft;
  return hex;
}
