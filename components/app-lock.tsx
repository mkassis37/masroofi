import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Platform, Pressable, Text, View } from "react-native";
import { nativeBridge } from "@/lib/native-bridge";
import { useThemeContext } from "@/lib/theme-provider";

export async function getLockEnabled(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  return nativeBridge.getLockEnabled();
}

const lockStateListeners = new Set<(enabled: boolean) => void>();

function subscribeLockState(listener: (enabled: boolean) => void): () => void {
  lockStateListeners.add(listener);
  return () => lockStateListeners.delete(listener);
}

export async function setLockEnabled(enabled: boolean): Promise<void> {
  if (Platform.OS === "android") await nativeBridge.setLockEnabled(enabled);
  lockStateListeners.forEach((listener) => listener(enabled));
}

export async function canUseDeviceAuthentication(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  return nativeBridge.canAuthenticate();
}

export function AppLock({ children }: { children: ReactNode }) {
  const { palette } = useThemeContext();
  const [ready, setReady] = useState(Platform.OS !== "android");
  const [enabled, setEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const lockedRef = useRef(false);
  const authenticating = useRef(false);
  lockedRef.current = locked;

  const requestAuthentication = useCallback(async () => {
    if (Platform.OS !== "android" || authenticating.current) return;
    authenticating.current = true;
    try {
      if (await nativeBridge.authenticate()) {
        lockedRef.current = false;
        setLocked(false);
      }
    } catch (error) {
      console.error("Masroofi: device authentication failed", error);
    } finally {
      authenticating.current = false;
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    let active = true;
    const unsubscribe = subscribeLockState((isEnabled) => {
      setEnabled(isEnabled);
      if (!isEnabled) {
        lockedRef.current = false;
        setLocked(false);
      }
    });
    void getLockEnabled()
      .then((isEnabled) => {
        if (!active) return;
        setEnabled(isEnabled);
        lockedRef.current = isEnabled;
        setLocked(isEnabled);
        setReady(true);
        void nativeBridge.markAppReady().catch((error) => {
          console.error("Masroofi: native startup readiness could not be acknowledged", error);
        });
        if (isEnabled) setTimeout(() => void requestAuthentication(), 250);
      })
      .catch((error) => {
        console.error("Masroofi: app-lock preference could not be read", error);
        if (active) {
          setEnabled(true);
          lockedRef.current = true;
          setLocked(true);
          setReady(true);
          void nativeBridge.markAppReady().catch((readyError) => {
            console.error("Masroofi: native startup readiness could not be acknowledged", readyError);
          });
          setTimeout(() => void requestAuthentication(), 250);
        }
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [requestAuthentication]);

  useEffect(() => {
    if (Platform.OS !== "android" || !enabled) return;
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      if (previous === "active" && next !== "active") {
        lockedRef.current = true;
        setLocked(true);
      }
      if (next === "active" && lockedRef.current) {
        void requestAuthentication();
      }
      previous = next;
    });
    return () => subscription.remove();
  }, [enabled, requestAuthentication]);

  if (!ready) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: palette.background }}><ActivityIndicator color={palette.primary} /></View>;
  }
  if (!locked) return <>{children}</>;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: palette.background }}>
      <Text style={{ color: palette.text, fontSize: 22, fontWeight: "800", marginBottom: 8 }}>مصروفي مقفل</Text>
      <Text style={{ color: palette.muted, textAlign: "center", marginBottom: 20 }}>أكّد هويتك بالبصمة أو بقفل الشاشة لفتح التطبيق.</Text>
      <Pressable onPress={() => void requestAuthentication()} style={{ backgroundColor: palette.primarySoft, paddingVertical: 12, paddingHorizontal: 22, borderRadius: 12, borderWidth: 1, borderColor: palette.primary }}>
        <Text style={{ color: palette.text, fontWeight: "800" }}>فتح التطبيق</Text>
      </Pressable>
    </View>
  );
}
