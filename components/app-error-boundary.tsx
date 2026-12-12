import { withAppPalette } from "@/lib/palette-styles";
import React, { useEffect } from "react";
import {
  NativeModules,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

type StartupErrorScreenProps = {
  onRetry: () => void;
};

export function StartupErrorScreen({ onRetry }: StartupErrorScreenProps) {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    NativeModules.MasroofiNative?.markAppReady?.().catch((error: unknown) => {
      console.error("Masroofi: could not release splash after startup error", error);
    });
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>تعذر تشغيل مصروفي</Text>
      <Text style={styles.message}>
        صار خطأ أثناء تجهيز التطبيق. بياناتك المحلية لم تُحذف بسبب ظهور هذه الرسالة.
        جرّب إعادة المحاولة، وإذا تكررت المشكلة تواصل معنا وأرسل صورة الشاشة.
      </Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
        <Text style={styles.buttonText}>إعادة المحاولة</Text>
      </Pressable>
    </View>
  );
}

type BoundaryProps = {
  children: React.ReactNode;
  onRetry: () => void;
};

type BoundaryState = {
  hasError: boolean;
};

export default class AppErrorBoundary extends React.Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Masroofi: application startup/render error", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <StartupErrorScreen onRetry={this.props.onRetry} />;
    }
    return this.props.children;
  }
}

const styles = withAppPalette(StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
    backgroundColor: "#F6F8FB",
  },
  title: {
    color: "#303A34",
    fontSize: 23,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 12,
  },
  message: {
    color: "#475467",
    fontSize: 16,
    lineHeight: 27,
    textAlign: "center",
    marginBottom: 24,
  },
  button: {
    borderRadius: 12,
    backgroundColor: "#E4EEE8",
    paddingVertical: 13,
    paddingHorizontal: 24,
  },
  buttonText: {
    color: "#252B27",
    fontSize: 16,
    fontWeight: "700",
  },
}));
