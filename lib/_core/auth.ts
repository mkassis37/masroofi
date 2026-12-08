import { Platform } from "react-native";
import { USER_INFO_KEY } from "@/constants/oauth";

export type User = {
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  lastSignedIn: Date;
};

// Cloud sign-in persistence is deliberately disabled until a Keystore-backed
// credential adapter is installed. Never downgrade session tokens to AsyncStorage.
let sessionToken: string | null = null;
let userInfo: User | null = null;

export async function getSessionToken(): Promise<string | null> {
  return Platform.OS === "web" ? null : sessionToken;
}
export async function setSessionToken(token: string): Promise<void> {
  if (Platform.OS !== "web") sessionToken = token;
}
export async function removeSessionToken(): Promise<void> {
  sessionToken = null;
}
export async function getUserInfo(): Promise<User | null> {
  if (Platform.OS === "web") {
    try {
      const raw = window.localStorage.getItem(USER_INFO_KEY);
      return raw ? JSON.parse(raw) as User : null;
    } catch { return null; }
  }
  return userInfo;
}
export async function setUserInfo(user: User): Promise<void> {
  if (Platform.OS === "web") {
    window.localStorage.setItem(USER_INFO_KEY, JSON.stringify(user));
    return;
  }
  userInfo = user;
}
export async function clearUserInfo(): Promise<void> {
  userInfo = null;
  if (Platform.OS === "web") window.localStorage.removeItem(USER_INFO_KEY);
}
