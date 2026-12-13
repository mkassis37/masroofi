import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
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
      const iconPath = `android/app/src/main/res/mipmap-${density}/ic_launcher.png`;
      expect(PNG.sync.read(readFileSync(iconPath)).width).toBe(size);
      expect(pngDimensions(iconPath)).toEqual({
        width: size,
        height: size,
      });
    }
    const appIconPath = "android/app/src/main/res/drawable-nodpi/masroofi_app_icon.png";
    expect(PNG.sync.read(readFileSync(appIconPath)).width).toBe(432);
    expect(pngDimensions(appIconPath)).toEqual({
      width: 432,
      height: 432,
    });
    const adaptive = readFileSync("android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml", "utf8");
    expect(adaptive).toContain("@drawable/masroofi_app_icon");
    expect(adaptive).not.toContain("<monochrome");

    const source = PNG.sync.read(readFileSync("assets/images/icon.png"));
    const installedIcon = PNG.sync.read(readFileSync(appIconPath));
    const sourceCenter = (Math.floor(source.height / 2) * source.width + Math.floor(source.width / 2)) * 4;
    const installedCenter = (Math.floor(installedIcon.height / 2) * installedIcon.width + Math.floor(installedIcon.width / 2)) * 4;
    for (let channel = 0; channel < 3; channel += 1) {
      expect(Math.abs(installedIcon.data[installedCenter + channel] - source.data[sourceCenter + channel])).toBeLessThanOrEqual(3);
    }

    const manifest = readFileSync("android/app/src/main/AndroidManifest.xml", "utf8");
    expect(manifest).toContain('android:label="${appLabel}"');
    const gradle = readFileSync("android/app/build.gradle", "utf8");
    expect(gradle).toContain('manifestPlaceholders = [appLabel: "مصروفي"]');
  });

  it("retains the original full-height welcome artwork in the app loading gate", () => {
    const artwork = readFileSync("assets/images/masroofi-welcome.webp");
    expect(artwork.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(artwork.subarray(8, 12).toString("ascii")).toBe("WEBP");
    const splashComponent = readFileSync("components/startup-splash.tsx", "utf8");
    expect(splashComponent).toContain("require(\"../assets/images/masroofi-welcome.webp\")");
    expect(splashComponent).toContain("resizeMode=\"contain\"");
    const app = readFileSync("App.tsx", "utf8");
    expect(app).toContain("ANDROID_STARTUP_SPLASH_DURATION_MS = 2_000");
    expect(app).toContain("!splashDurationElapsed || !hydrated || loading");
    expect(app).toContain("return <StartupSplash />");
    const appLock = readFileSync("components/app-lock.tsx", "utf8");
    expect(appLock).toContain("return <StartupSplash />");
    const androidSplashTheme = readFileSync("android/app/src/main/res/values-v31/styles.xml", "utf8");
    expect(androidSplashTheme).toContain("@android:color/transparent");
    expect(androidSplashTheme).not.toContain("@drawable/masroofi_app_icon");
    const androidLaunchBackground = readFileSync("android/app/src/main/res/drawable/launch_background.xml", "utf8");
    expect(androidLaunchBackground).not.toContain("@drawable/masroofi_app_icon");
  });
});
