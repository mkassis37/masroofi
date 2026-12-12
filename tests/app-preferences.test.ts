import { describe, expect, it } from "vitest";
import { DEFAULT_PALETTE_ID } from "../lib/app-palettes";
import { mergeStoredPreferences } from "../lib/app-preferences";

describe("saved app preferences", () => {
  it("restores a selected palette after the preferences load on restart", () => {
    const saved = JSON.stringify({ language: "en", paletteId: "royal", fontScale: 1.15 });
    const restored = mergeStoredPreferences(saved);
    expect(restored.paletteId).toBe("royal");
    expect(restored.language).toBe("en");
    expect(restored.fontScale).toBe(1.15);
  });

  it("keeps older user preferences and uses the official palette by default", () => {
    const restored = mergeStoredPreferences(JSON.stringify({ language: "ar", numberStyle: "western" }));
    expect(restored.paletteId).toBe(DEFAULT_PALETTE_ID);
    expect(restored.language).toBe("ar");
    expect(restored.numberStyle).toBe("western");
  });

  it("keeps safe defaults if the stored preference record is malformed", () => {
    expect(mergeStoredPreferences("not-json").paletteId).toBe(DEFAULT_PALETTE_ID);
  });
});
