import React, { useCallback, useMemo, useState } from "react";
import { AppRegistry } from "react-native";
import { name as appName } from "./app.json";
import AppErrorBoundary, { StartupErrorScreen } from "./components/app-error-boundary";

function Root() {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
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

  if (!AppComponent) {
    return <StartupErrorScreen onRetry={retry} />;
  }

  return (
    <AppErrorBoundary key={attempt} onRetry={retry}>
      <AppComponent />
    </AppErrorBoundary>
  );
}

AppRegistry.registerComponent(appName, () => Root);
