import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function pngDimensions(path) {
  const image = readFileSync(path);
  expect(image.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return { width: image.readUInt32BE(16), height: image.readUInt32BE(20) };
}

describe("Masroofi Android identity assets", () => {
  it("keeps the square icon at every Android launcher density and adaptive sizes", () => {
    const expected = [
      ["mdpi", 48],
      ["hdpi", 72],
      ["xhdpi", 96],
      ["xxhdpi", 144],
      ["xxxhdpi", 192],
    ];
    for (const [density, size] of expected) {
      expect(pngDimensions(`android/app/src/main/res/mipmap-${density}/ic_launcher.png`)).toEqual({
        width: size,
        height: size,
      });
    }
    expect(pngDimensions("android/app/src/main/res/drawable-nodpi/masroofi_app_icon.png")).toEqual({
      width: 256,
      height: 256,
    });
    const adaptive = readFileSync("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml", "utf8");
    expect(adaptive).toContain("@drawable/masroofi_app_icon");
    expect(adaptive).toContain("<monochrome android:drawable=\"@drawable/masroofi_app_icon\" />");
  });

  it("retains the original full-height welcome artwork in the app loading gate", () => {
    const artwork = readFileSync("assets/images/masroofi-welcome.webp");
    expect(artwork.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(artwork.subarray(8, 12).toString("ascii")).toBe("WEBP");
    const app = readFileSync("App.tsx", "utf8");
    expect(app).toContain("require(\"./assets/images/masroofi-welcome.webp\")");
    expect(app).toContain("resizeMode=\"contain\"");
  });
});
