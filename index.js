import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AppRegistry, DeviceEventEmitter } from "react-native";
import { name as appName } from "./app.json";
import AppErrorBoundary, { StartupErrorScreen } from "./components/app-error-boundary";

const STARTUP_ERROR_EVENT = "MasroofiFatalStartupError";
let hasFatalStartupError = false;

// Handle fatal JavaScript startup/runtime exceptions before loading the app module.
// The user sees a recoverable Arabic screen instead of the development red error UI.
const errorUtils = global.ErrorUtils;
const previousGlobalHandler = errorUtils?.getGlobalHandler?.();
errorUtils?.setGlobalHandler?.((error, isFatal) => {
  if (!isFatal) {
    previousGlobalHandler?.(error, isFatal);
    return;
  }
  hasFatalStartupError = true;
  console.error("Masroofi: fatal JavaScript startup/runtime error", error);
  DeviceEventEmitter.emit(STARTUP_ERROR_EVENT);
});

function Root() {
  const [attempt, setAttempt] = useState(0);
  const [hasRuntimeError, setHasRuntimeError] = useState(hasFatalStartupError);
  const retry = useCallback(() => {
    hasFatalStartupError = false;
    setHasRuntimeError(false);
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(STARTUP_ERROR_EVENT, () => {
      setHasRuntimeError(true);
    });
    if (hasFatalStartupError) setHasRuntimeError(true);
    return () => subscription.remove();
  }, []);

  const AppComponent = useMemo(() => {
    try {
      const loaded = require("./App");
      if (typeof loaded?.default !== "function") {
        throw new Error("The application entry module did not export a component");
      }
      return loaded.default;
    } catch (error) {
      console.error("Masroofi: application module failed to load", error);
      return null;
    }
  }, [attempt]);

  if (hasRuntimeError || !AppComponent) {
    return React.createElement(StartupErrorScreen, { onRetry: retry });
  }

  return React.createElement(
    AppErrorBoundary,
    { key: attempt, onRetry: retry },
    React.createElement(AppComponent),
  );
}

AppRegistry.registerComponent(appName, () => Root);
