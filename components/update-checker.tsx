import { useEffect, useRef, useState } from "react";
import { Alert, AppState, Linking, Platform } from "react-native";
import { useI18n } from "@/lib/i18n";
import { useAppPreferences } from "@/lib/app-preferences";
import { fetchLatestRelease, getAvailableUpdate, type AvailableUpdate } from "@/lib/github-releases";
import { nativeBridge } from "@/lib/native-bridge";

const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;

async function openUpdateLink(update: AvailableUpdate) {
  await Linking.openURL(update.downloadUrl ?? update.releaseUrl);
}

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
            ? `Version ${update.version} is available. Open GitHub to download the latest APK.`
            : `الإصدار ${update.version} متوفر الآن. افتح GitHub لتنزيل أحدث نسخة من التطبيق.`,
          [
            { text: language === "en" ? "Later" : "لاحقًا", style: "cancel" },
            { text: language === "en" ? "Update now" : "تحديث الآن", onPress: () => { void openUpdateLink(update).catch(() => undefined); } },
          ],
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
