import { useEffect, useRef, useState } from "react";
import { Alert, AppState, Platform } from "react-native";
import { useI18n } from "@/lib/i18n";
import { useAppPreferences } from "@/lib/app-preferences";
import { fetchLatestRelease, getAvailableUpdate } from "@/lib/github-releases";
import { nativeBridge } from "@/lib/native-bridge";

const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;

export function UpdateChecker() {
  const { language } = useI18n();
  const { autoGitHubChecks } = useAppPreferences();
  const [installedVersion, setInstalledVersion] = useState("2.0.2");
  const lastCheckAt = useRef(0);
  const isChecking = useRef(false);
  const alertedVersion = useRef<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    let active = true;
    void nativeBridge.getAppVersion().then((version) => {
      if (active) setInstalledVersion(version);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const checkForUpdate = async () => {
      if (Platform.OS === "web" || !autoGitHubChecks || isChecking.current ||
          Date.now() - lastCheckAt.current < CHECK_INTERVAL_MS) return;
      isChecking.current = true;
      try {
        const release = await fetchLatestRelease();
        lastCheckAt.current = Date.now();
        const update = getAvailableUpdate(release, installedVersion);
        if (!update || alertedVersion.current === update.version) return;
        alertedVersion.current = update.version;
        Alert.alert(
          language === "en" ? "A new Masroofi update is available" : "يتوفر تحديث جديد لمصروفي",
          language === "en"
            ? `Version ${update.version} is available. Open Settings > About Masroofi to download and install it in the app.`
            : `الإصدار ${update.version} متوفر. افتح الإعدادات > عن مصروفي لتنزيله وتثبيته من داخل التطبيق.`,
          [{ text: language === "en" ? "OK" : "حسنًا" }],
        );
      } catch {
        lastCheckAt.current = 0;
      } finally {
        isChecking.current = false;
      }
    };
    void checkForUpdate();
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void checkForUpdate();
    });
    return () => subscription.remove();
  }, [language, autoGitHubChecks, installedVersion]);
  return null;
}
