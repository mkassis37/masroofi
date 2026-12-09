import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { nativeBridge } from "@/lib/native-bridge";

const SAFETY_BACKUP_KEY = "masroofi-encrypted-safety-backup-v1";

export async function saveEncryptedBackupFile(contents: string, fileName: string): Promise<boolean> {
  if (Platform.OS === "android") {
    return (await nativeBridge.createBackupFile(contents, fileName)) !== null;
  }
  if (Platform.OS !== "web" || typeof document === "undefined") {
    throw new Error("Backup files are supported on Android and in a web browser.");
  }
  const blob = new Blob([contents], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

export async function chooseEncryptedBackupFile(): Promise<string | null> {
  if (Platform.OS === "android") return nativeBridge.restoreBackupFile();
  if (Platform.OS !== "web" || typeof document === "undefined") {
    throw new Error("Backup files are supported on Android and in a web browser.");
  }
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        if (file.size > 25 * 1024 * 1024) throw new Error("The selected backup exceeds 25 MB.");
        resolve(await file.text());
      } catch (error) {
        reject(error);
      }
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function writeEncryptedSafetyBackup(contents: string): Promise<void> {
  const fileName = `masroofi-safety-${new Date().toISOString().slice(0, 10)}.json`;
  const saved = await saveEncryptedBackupFile(contents, fileName);
  if (!saved) {
    throw new Error("The encrypted safety copy was not saved. Existing data was not changed.");
  }
  if (Platform.OS === "web") await AsyncStorage.setItem(SAFETY_BACKUP_KEY, contents);
}
