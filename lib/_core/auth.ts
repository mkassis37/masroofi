import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { nativeBridge } from "@/lib/native-bridge";
import { USER_INFO_KEY } from "@/constants/oauth";

export type User = {
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  lastSignedIn: Date;
};

const USER_INFO_STORAGE_KEY = "masroofi-user-info-v1";
let fallbackSessionToken: string | null = null;

export async function getSessionToken(): Promise<string | null> {
  if (Platform.OS === "android") return nativeBridge.getSessionToken();
  return Platform.OS === "web" ? null : fallbackSessionToken;
}
export async function setSessionToken(token: string): Promise<void> {
  if (Platform.OS === "android") return nativeBridge.setSessionToken(token);
  if (Platform.OS !== "web") fallbackSessionToken = token;
}
export async function removeSessionToken(): Promise<void> {
  fallbackSessionToken = null;
  if (Platform.OS === "android") await nativeBridge.removeSessionToken();
}
export async function getUserInfo(): Promise<User | null> {
  if (Platform.OS === "web") {
    try {
      const raw = window.localStorage.getItem(USER_INFO_KEY);
      return raw ? JSON.parse(raw) as User : null;
    } catch { return null; }
  }
  try {
    const raw = await AsyncStorage.getItem(USER_INFO_STORAGE_KEY);
    return raw ? JSON.parse(raw) as User : null;
  } catch { return null; }
}
export async function setUserInfo(user: User): Promise<void> {
  if (Platform.OS === "web") {
    window.localStorage.setItem(USER_INFO_KEY, JSON.stringify(user));
    return;
  }
  await AsyncStorage.setItem(USER_INFO_STORAGE_KEY, JSON.stringify(user));
}
export async function clearUserInfo(): Promise<void> {
  if (Platform.OS === "web") window.localStorage.removeItem(USER_INFO_KEY);
  else await AsyncStorage.removeItem(USER_INFO_STORAGE_KEY);
}
