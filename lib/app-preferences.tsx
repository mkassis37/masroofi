import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type AppLanguage = "ar" | "en";
export type BrightnessMode = "system" | "light" | "dark";
export type { PaletteId } from "./app-palettes";
export type { NumberStyle } from "./number-format";
import type { NumberStyle } from "./number-format";
import { DEFAULT_PALETTE_ID, normalizePaletteId, type PaletteId } from "./app-palettes";

export type Preferences = {
  language: AppLanguage;
  fontScale: number;
  brightness: BrightnessMode;
  paletteId: PaletteId;
  numberStyle: NumberStyle;
  lastBackupAt: number | null;
  reminderDays: number;
  autoGitHubChecks: boolean;
  autoOtaChecks: boolean;
  ledgerSortDirection: "desc" | "asc";
  updatedAt: number;
};

type PreferencesContextValue = Preferences & {
  hydrated: boolean;
  setLanguage: (value: AppLanguage) => void;
  setFontScale: (value: number) => void;
  setBrightness: (value: BrightnessMode) => void;
  setPaletteId: (value: PaletteId) => void;
  setNumberStyle: (value: NumberStyle) => void;
  applySyncedPreferences: (
    language: AppLanguage,
    numberStyle: NumberStyle,
    updatedAt: number,
  ) => void;
  markBackupComplete: () => void;
  snoozeBackupReminder: () => void;
  setAutoGitHubChecks: (value: boolean) => void;
  setAutoOtaChecks: (value: boolean) => void;
  setLedgerSortDirection: (value: "desc" | "asc") => void;
};

const KEY = "masroofi-app-preferences-v1";
const defaults: Preferences = {
  language: "ar",
  fontScale: 1,
  brightness: "system",
  paletteId: DEFAULT_PALETTE_ID,
  numberStyle: "arabic-indic",
  lastBackupAt: null,
  reminderDays: 30,
  autoGitHubChecks: false,
  autoOtaChecks: false,
  ledgerSortDirection: "desc",
  updatedAt: 0,
};

export function mergeStoredPreferences(raw: string | null): Preferences {
  if (!raw) return { ...defaults };
  try {
    const saved = JSON.parse(raw) as Partial<Preferences> & {
      autoUpdateChecks?: boolean;
    };
    const legacyAutoUpdateChecks =
      typeof saved.autoUpdateChecks === "boolean" ? saved.autoUpdateChecks : true;
    return {
      ...defaults,
      ...saved,
      paletteId: normalizePaletteId(saved.paletteId),
      autoGitHubChecks:
        typeof saved.autoGitHubChecks === "boolean"
          ? saved.autoGitHubChecks
          : legacyAutoUpdateChecks,
      autoOtaChecks:
        typeof saved.autoOtaChecks === "boolean"
          ? saved.autoOtaChecks
          : legacyAutoUpdateChecks,
    };
  } catch {
    return { ...defaults };
  }
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function AppPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<Preferences>(defaults);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        setState(mergeStoredPreferences(raw));
      })
      .catch(() => undefined)
      .finally(() => setHydrated(true));
  }, []);
  useEffect(() => {
    if (hydrated)
      AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => undefined);
  }, [hydrated, state]);
  const updateLocal = <T extends Partial<Preferences>>(patch: T) =>
    setState((current) => ({ ...current, ...patch }));
  const touchSynced = <T extends Partial<Preferences>>(patch: T) =>
    setState((current) => ({ ...current, ...patch, updatedAt: Date.now() }));
  const value = useMemo(
    () => ({
      ...state,
      hydrated,
      setLanguage: (language: AppLanguage) =>
        state.language === language ? undefined : touchSynced({ language }),
      setFontScale: (fontScale: number) => updateLocal({ fontScale }),
      setBrightness: (brightness: BrightnessMode) =>
        updateLocal({ brightness }),
      setPaletteId: (paletteId: PaletteId) => updateLocal({ paletteId }),
      setNumberStyle: (numberStyle: NumberStyle) =>
        state.numberStyle === numberStyle
          ? undefined
          : touchSynced({ numberStyle }),
      applySyncedPreferences: (
        language: AppLanguage,
        numberStyle: NumberStyle,
        updatedAt: number,
      ) =>
        setState((current) => ({
          ...current,
          language,
          numberStyle,
          updatedAt,
        })),
      markBackupComplete: () =>
        setState((current) => ({ ...current, lastBackupAt: Date.now() })),
      snoozeBackupReminder: () =>
        setState((current) => ({ ...current, lastBackupAt: Date.now() })),
      setAutoGitHubChecks: (autoGitHubChecks: boolean) =>
        updateLocal({ autoGitHubChecks }),
      setAutoOtaChecks: (autoOtaChecks: boolean) =>
        updateLocal({ autoOtaChecks }),
      setLedgerSortDirection: (ledgerSortDirection: "desc" | "asc") =>
        updateLocal({ ledgerSortDirection }),
    }),
    [hydrated, state],
  );
  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const value = useContext(PreferencesContext);
  if (!value)
    throw new Error(
      "useAppPreferences must be used inside AppPreferencesProvider",
    );
  return value;
}

export function shouldShowBackupReminder(
  lastBackupAt: number | null,
  reminderDays = 30,
) {
  return (
    !lastBackupAt ||
    Date.now() - lastBackupAt >= reminderDays * 24 * 60 * 60 * 1000
  );
}
