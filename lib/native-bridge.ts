import { NativeModules, Platform } from "react-native";

type SavedDocument = {
  uri: string;
  mimeType: string;
  fileName: string;
};

export type UpdateInstallResult = "permission_required" | "installer_opened";

type MasroofiNativeBridge = {
  getAppVersion(): Promise<string>;
  downloadUpdate(url: string, expectedSha256?: string | null): Promise<void>;
  installDownloadedUpdate(): Promise<UpdateInstallResult>;
  markAppReady(): Promise<void>;
  canAuthenticate(): Promise<boolean>;
  authenticate(): Promise<boolean>;
  getLockEnabled(): Promise<boolean>;
  setLockEnabled(enabled: boolean): Promise<void>;
  getSessionToken(): Promise<string | null>;
  setSessionToken(token: string): Promise<void>;
  removeSessionToken(): Promise<void>;
  encryptBackup(payload: string, password: string): Promise<string>;
  decryptBackup(envelope: string, password: string): Promise<string>;
  createBackupFile(encryptedJson: string, fileName: string): Promise<SavedDocument | null>;
  restoreBackupFile(): Promise<string | null>;
  createPdfFile(
    title: string,
    subtitle: string,
    rows: string[],
    fileName: string,
  ): Promise<SavedDocument | null>;
  vibrate(milliseconds: number): Promise<void>;
};

const bridge = NativeModules.MasroofiNative as MasroofiNativeBridge | undefined;

function requireAndroidBridge(): MasroofiNativeBridge {
  if (Platform.OS !== "android" || !bridge) {
    throw new Error("This native feature is available in the Android application.");
  }
  return bridge;
}

export const nativeBridge = {
  getAppVersion: () => requireAndroidBridge().getAppVersion(),
  downloadUpdate: (url: string, expectedSha256?: string | null) =>
    requireAndroidBridge().downloadUpdate(url, expectedSha256),
  installDownloadedUpdate: () => requireAndroidBridge().installDownloadedUpdate(),
  markAppReady: () => requireAndroidBridge().markAppReady(),
  canAuthenticate: () => requireAndroidBridge().canAuthenticate(),
  authenticate: () => requireAndroidBridge().authenticate(),
  getLockEnabled: () => requireAndroidBridge().getLockEnabled(),
  setLockEnabled: (enabled: boolean) => requireAndroidBridge().setLockEnabled(enabled),
  getSessionToken: () => requireAndroidBridge().getSessionToken(),
  setSessionToken: (token: string) => requireAndroidBridge().setSessionToken(token),
  removeSessionToken: () => requireAndroidBridge().removeSessionToken(),
  encryptBackup: (payload: string, password: string) =>
    requireAndroidBridge().encryptBackup(payload, password),
  decryptBackup: (envelope: string, password: string) =>
    requireAndroidBridge().decryptBackup(envelope, password),
  createBackupFile: (payload: string, fileName: string) =>
    requireAndroidBridge().createBackupFile(payload, fileName),
  restoreBackupFile: () => requireAndroidBridge().restoreBackupFile(),
  createPdfFile: (title: string, subtitle: string, rows: string[], fileName: string) =>
    requireAndroidBridge().createPdfFile(title, subtitle, rows, fileName),
  vibrate: (milliseconds: number) => requireAndroidBridge().vibrate(milliseconds),
};
