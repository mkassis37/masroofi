import "react-native-gesture-handler";
import "./global.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Platform, StatusBar, View, useColorScheme } from "react-native";
import { NavigationContainer, type LinkingOptions } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaFrameContext, SafeAreaInsetsContext, SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from "react-native-safe-area-context";
import type { EdgeInsets, Metrics, Rect } from "react-native-safe-area-context";
import { AppPreferencesProvider, useAppPreferences } from "@/lib/app-preferences";
import { FinanceProvider, useFinance } from "@/lib/finance-context";
import { ThemeProvider } from "@/lib/theme-provider";
import { AppLock } from "@/components/app-lock";
import { CloudPreferencesSync } from "@/components/cloud-preferences-sync";
import { UpdateChecker } from "@/components/update-checker";
import { HapticTab } from "@/components/haptic-tab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { nativeBridge } from "@/lib/native-bridge";
import { useColors } from "@/hooks/use-colors";
import { useI18n } from "@/lib/i18n";
import { trpc, createTRPCClient } from "@/lib/trpc";
import { initManusRuntime, subscribeSafeAreaInsets } from "@/lib/_core/manus-runtime";
import HomeScreen from "@/screens/HomeScreen";
import EntriesScreen from "@/screens/EntriesScreen";
import ReportsScreen from "@/screens/ReportsScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import OAuthCallbackScreen from "@/screens/OAuthCallbackScreen";

export type RootStackParamList = {
  MainTabs: undefined;
  OAuthCallback: { code?: string; state?: string; error?: string; sessionToken?: string; user?: string } | undefined;
};
export type MainTabParamList = {
  Home: undefined;
  Entries: undefined;
  Reports: undefined;
  Settings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();
const DEFAULT_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };
const DEFAULT_FRAME: Rect = { x: 0, y: 0, width: 0, height: 0 };
const ANDROID_STARTUP_SPLASH_DURATION_MS = 2_000;

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ["manusmyfinancetracker://"],
  config: {
    screens: {
      MainTabs: { path: "", screens: { Home: "", Entries: "entries", Reports: "reports", Settings: "settings" } },
      OAuthCallback: { path: "oauth/callback", parse: {
        code: value => value,
        state: value => value,
        error: value => value,
        sessionToken: value => value,
        user: value => value,
      } },
    },
  },
};

function MainTabs() {
  const colors = useColors();
  const { t } = useI18n();
  const { bottom } = useSafeAreaInsets();
  const bottomPadding = Platform.OS === "web" ? 12 : Math.max(bottom, 8);
  return (
    <Tabs.Navigator screenOptions={{
      tabBarActiveTintColor: colors.tint,
      headerShown: false,
      tabBarButton: props => <HapticTab {...props} />,
      tabBarStyle: { paddingTop: 8, paddingBottom: bottomPadding, height: 56 + bottomPadding, backgroundColor: colors.background, borderTopColor: colors.border, borderTopWidth: 0.5, elevation: 8, shadowColor: "#164E46", shadowOpacity: 0.08, shadowRadius: 12 },
      tabBarLabelStyle: { fontFamily: "System", fontSize: 11 },
    }}>
      <Tabs.Screen name="Home" component={HomeScreen} options={{ title: t("ملخص"), tabBarIcon: ({ color }) => <IconSymbol size={24} name="house.fill" color={color} /> }} />
      <Tabs.Screen name="Entries" component={EntriesScreen} options={{ title: t("الدفتر"), tabBarIcon: ({ color }) => <IconSymbol size={24} name="receipt.fill" color={color} /> }} />
      <Tabs.Screen name="Reports" component={ReportsScreen} options={{ title: t("التقارير"), tabBarIcon: ({ color }) => <IconSymbol size={24} name="chart.bar.fill" color={color} /> }} />
      <Tabs.Screen name="Settings" component={SettingsScreen} options={{ title: t("الإعدادات"), tabBarIcon: ({ color }) => <IconSymbol size={24} name="gearshape.fill" color={color} /> }} />
    </Tabs.Navigator>
  );
}

function LanguageTransition({ children }: { children: React.ReactNode }) {
  const { language } = useAppPreferences();
  const previousLanguage = useRef(language);
  const opacity = useSharedValue(1);
  const translateX = useSharedValue(0);
  useEffect(() => {
    if (previousLanguage.current === language) return;
    previousLanguage.current = language;
    opacity.value = 0.86;
    translateX.value = language === "en" ? -12 : 12;
    const timing = { duration: 280, easing: Easing.out(Easing.cubic) };
    opacity.value = withTiming(1, timing);
    translateX.value = withTiming(0, timing);
  }, [language, opacity, translateX]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: translateX.value }] }));
  return <Animated.View style={[{ flex: 1 }, animatedStyle]}>{children}</Animated.View>;
}

function AppReadyGate({ children }: { children: React.ReactNode }) {
  const { hydrated, language } = useAppPreferences();
  const { loading } = useFinance();
  const [splashDurationElapsed, setSplashDurationElapsed] = useState(
    Platform.OS !== "android",
  );
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const timeout = setTimeout(
      () => setSplashDurationElapsed(true),
      ANDROID_STARTUP_SPLASH_DURATION_MS,
    );
    return () => clearTimeout(timeout);
  }, []);
  useEffect(() => {
    if (
      Platform.OS === "android" &&
      splashDurationElapsed &&
      hydrated &&
      !loading
    ) {
      void nativeBridge.markAppReady().catch(() => undefined);
    }
  }, [hydrated, loading, splashDurationElapsed]);
  if (!splashDurationElapsed || !hydrated || loading) {
    return <View accessibilityLabel={language === "en" ? "Loading Masroofi" : "جارٍ تحميل مصروفي"} style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F5EBDD" }}>
      <Image source={require("./assets/images/masroofi-welcome.webp")} resizeMode="contain" style={{ width: "100%", height: "100%" }} />
    </View>;
  }
  return <>{children}</>;
}

function NavigationRoot() {
  const scheme = useColorScheme();
  const { hydrated } = useAppPreferences();
  const { loading } = useFinance();
  const appReady = hydrated && !loading;
  return <>
    {appReady ? <CloudPreferencesSync /> : null}
    {appReady ? <UpdateChecker /> : null}
    <AppReadyGate>
      <NavigationContainer linking={linking}>
        <Stack.Navigator initialRouteName="MainTabs" screenOptions={{ headerShown: false }}>
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="OAuthCallback" component={OAuthCallbackScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </AppReadyGate>
    <StatusBar barStyle={scheme === "dark" ? "light-content" : "dark-content"} />
  </>;
}

export default function App() {
  const initialInsets = initialWindowMetrics?.insets ?? DEFAULT_INSETS;
  const initialFrame = initialWindowMetrics?.frame ?? DEFAULT_FRAME;
  const [insets, setInsets] = useState<EdgeInsets>(initialInsets);
  const [frame, setFrame] = useState<Rect>(initialFrame);
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } }));
  const [trpcClient] = useState(() => createTRPCClient());
  const handleSafeAreaUpdate = useCallback((metrics: Metrics) => {
    setInsets(metrics.insets);
    setFrame(metrics.frame);
  }, []);
  useEffect(() => {
    initManusRuntime();
    if (Platform.OS !== "web") return;
    return subscribeSafeAreaInsets(handleSafeAreaUpdate);
  }, [handleSafeAreaUpdate]);
  const providerInitialMetrics = useMemo(() => {
    const metrics = initialWindowMetrics ?? { insets: initialInsets, frame: initialFrame };
    return { ...metrics, insets: { ...metrics.insets, top: Math.max(metrics.insets.top, 16), bottom: Math.max(metrics.insets.bottom, 12) } };
  }, [initialInsets, initialFrame]);
  const appContent = <GestureHandlerRootView style={{ flex: 1 }}>
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <NavigationRoot />
      </QueryClientProvider>
    </trpc.Provider>
  </GestureHandlerRootView>;
  const safeContent = Platform.OS === "web"
    ? <SafeAreaProvider initialMetrics={providerInitialMetrics}><SafeAreaFrameContext.Provider value={frame}><SafeAreaInsetsContext.Provider value={insets}><LanguageTransition>{appContent}</LanguageTransition></SafeAreaInsetsContext.Provider></SafeAreaFrameContext.Provider></SafeAreaProvider>
    : <SafeAreaProvider initialMetrics={providerInitialMetrics}><LanguageTransition>{appContent}</LanguageTransition></SafeAreaProvider>;
  return <AppPreferencesProvider><ThemeProvider><FinanceProvider><AppLock>{safeContent}</AppLock></FinanceProvider></ThemeProvider></AppPreferencesProvider>;
}
