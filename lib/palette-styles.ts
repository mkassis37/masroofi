import { resolveAppPalette, themedColor, type AppPalette } from "./app-palettes";

let activePalette = resolveAppPalette("masroofi");

export function setActiveAppPalette(palette: AppPalette) {
  activePalette = palette;
}

function mapStyle(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(mapStyle);
  if (!value || typeof value !== "object") return value;
  const mapped: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "string" && (key === "color" || key.endsWith("Color"))) {
      mapped[key] = themedColor(item, activePalette);
    } else {
      mapped[key] = mapStyle(item);
    }
  }
  return mapped;
}

/** Maps legacy literal styles to the selected app palette at render time. */
export function withAppPalette<T extends object>(styles: T): T {
  return new Proxy(styles, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver) as unknown;
      return mapStyle(value);
    },
  });
}
