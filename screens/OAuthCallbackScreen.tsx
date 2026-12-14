import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ThemedView } from "@/components/themed-view";
import * as Api from "@/lib/_core/api";
import * as Auth from "@/lib/_core/auth";
import type { RootStackParamList } from "@/App";

type CallbackRoute = RouteProp<RootStackParamList, "OAuthCallback">;
type CallbackNavigation = NativeStackNavigationProp<RootStackParamList, "OAuthCallback">;

export default function OAuthCallbackScreen() {
  const navigation = useNavigation<CallbackNavigation>();
  const route = useRoute<CallbackRoute>();
  const params = route.params ?? {};
  const [status, setStatus] = useState<"processing" | "success" | "error">("processing");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let redirectTimer: ReturnType<typeof setTimeout> | undefined;
    const redirectHome = () => {
      if (!active) return;
      redirectTimer = setTimeout(() => {
        if (active) navigation.reset({ index: 0, routes: [{ name: "MainTabs" }] });
      }, 1000);
    };
    const handleCallback = async () => {
      try {
        let code = params.code ?? null;
        let state = params.state ?? null;
        let error = params.error ?? null;
        let sessionToken = params.sessionToken ?? null;
        let encodedUser = params.user ?? null;

        if (!code && !state && !error && !sessionToken) {
          const initialUrl = await Linking.getInitialURL();
          if (initialUrl) {
            try {
              const parsed = new URL(initialUrl);
              code = parsed.searchParams.get("code");
              state = parsed.searchParams.get("state");
              error = parsed.searchParams.get("error");
              sessionToken = parsed.searchParams.get("sessionToken");
              encodedUser = parsed.searchParams.get("user");
            } catch {
              const query = initialUrl.split("?")[1] ?? "";
              const search = new URLSearchParams(query);
              code = search.get("code");
              state = search.get("state");
              error = search.get("error");
              sessionToken = search.get("sessionToken");
              encodedUser = search.get("user");
            }
          }
        }

        if (error) throw new Error(error);
        if (sessionToken) {
          await Auth.setSessionToken(sessionToken);
          if (encodedUser) {
            try {
              const decoded = typeof atob !== "undefined"
                ? atob(encodedUser)
                : Buffer.from(encodedUser, "base64").toString("utf-8");
              const userData = JSON.parse(decoded);
              const userInfo: Auth.User = {
                id: userData.id,
                openId: userData.openId,
                name: userData.name,
                email: userData.email,
                loginMethod: userData.loginMethod,
                lastSignedIn: new Date(userData.lastSignedIn || Date.now()),
              };
              await Auth.setUserInfo(userInfo);
            } catch {
              // A valid session remains usable even if optional profile metadata is malformed.
            }
          }
          if (active) setStatus("success");
          redirectHome();
          return;
        }

        if (!code || !state) throw new Error("Missing code or state parameter");
        const result = await Api.exchangeOAuthCode(code, state);
        if (!result.sessionToken) throw new Error("No session token received");
        await Auth.setSessionToken(result.sessionToken);
        if (result.user) {
          await Auth.setUserInfo({
            id: result.user.id,
            openId: result.user.openId,
            name: result.user.name,
            email: result.user.email,
            loginMethod: result.user.loginMethod,
            lastSignedIn: new Date(result.user.lastSignedIn || Date.now()),
          });
        }
        if (active) setStatus("success");
        redirectHome();
      } catch (cause) {
        if (!active) return;
        setStatus("error");
        setErrorMessage(cause instanceof Error ? cause.message : "Failed to complete authentication");
      }
    };
    void handleCallback();
    return () => {
      active = false;
      if (redirectTimer) clearTimeout(redirectTimer);
    };
  }, [navigation, params.code, params.state, params.error, params.sessionToken, params.user]);

  return <SafeAreaView className="flex-1" edges={["top", "bottom", "left", "right"]}>
    <ThemedView className="flex-1 items-center justify-center gap-4 p-5">
      {status === "processing" && <><ActivityIndicator size="large" /><Text className="mt-4 text-base leading-6 text-center text-foreground">Completing authentication...</Text></>}
      {status === "success" && <><Text className="text-base leading-6 text-center text-foreground">Authentication successful!</Text><Text className="text-base leading-6 text-center text-foreground">Redirecting...</Text></>}
      {status === "error" && <><Text className="mb-2 text-xl font-bold leading-7 text-error">Authentication failed</Text><Text className="text-base leading-6 text-center text-foreground">{errorMessage}</Text></>}
    </ThemedView>
  </SafeAreaView>;
}
