# Expo removal and native migration inventory

Branch: migration/no-expo-native-transition-20261208
Base: migration/no-expo-android-final
Safety: main is not modified.

## Removed from package manifest in this migration step
- All direct expo and expo-* runtime dependencies.
- @expo/vector-icons.
- Expo-specific development dependencies (@expo/ngrok, eslint-config-expo).
- Metro start no longer reads EXPO_PORT.

## Native application baseline
- React Native CLI 0.81.5.
- React Navigation already used by the application.
- Android Gradle project and native Application/Activity already exist.
- Android SDK/NDK configuration targets API 36 and NDK 28.2.

## Features that require native replacements or explicit deferral
| Existing feature | Expo dependency | Migration status |
|---|---|---|
| Device biometric app lock | expo-local-authentication | Temporarily disabled; AndroidX BiometricPrompt replacement remains required |
| Lock preference secure storage | expo-secure-store | Disabled together with app lock; no insecure AsyncStorage fallback |
| PDF generation | expo-print | Temporarily disabled; reports screen remains but PDF export is paused |
| PDF file persistence | expo-file-system/legacy | Temporarily disabled |
| PDF sharing | expo-sharing | Temporarily disabled |
| OTA updates | expo-updates | Removed from product plan; use signed Google Play releases |
| App version metadata | expo-constants | Currently set to 2.0.2 in update checker; replace with BuildConfig before release |
| External links | expo-linking | Replaced with React Native Linking in OAuth and external-link helpers |
| Tab haptics | expo-haptics | Temporarily removed; tab navigation still works without haptic feedback |
| Icons | @expo/vector-icons / expo-symbols | Replaced with local text glyph mapping; visual polish can be revisited |
| Expo app config/plugins | app.config.ts | Remove after native manifest/resources are verified |
| EAS build/update | EAS workflows/config | EAS workflows/config removed; native Gradle CI added |

## Required validation before calling the migration complete
- Search all tracked source/config/workflow files for Expo imports, plugin references, EAS tokens, and expo commands.
- Regenerate and commit pnpm-lock.yaml from the new manifest.
- Run frozen install, TypeScript, unit tests, lint, and Android Gradle assemble.
- Verify APK contents and 16 KB ELF alignment for every packaged native .so.
- Keep legacy app data intact; do not uninstall/clear app data as part of migration.
- Test the resulting APK on a physical Android 16 device before any merge.

## Explicitly disabled / reduced functionality in this migration
- Device biometric app lock: removed from Settings and temporarily bypassed. Do not treat the app as having an app-level biometric lock.
- PDF report export: temporarily disabled; the export action shows a notice.
- Import/restore from a JSON backup file: temporarily disabled. Existing in-app ledger data and backup payload validation remain; backup export currently shares JSON text rather than creating a file.
- Persistent cloud sign-in credentials: temporarily disabled to avoid storing session tokens insecurely. Cloud authentication/sync may not persist across restarts.
- OTA JavaScript updates: removed; distribute complete native builds through Google Play/GitHub releases.
- Tab haptic feedback: removed; navigation remains functional.

## Current limitation
Removing direct Expo packages is a manifest step, not proof of a complete bare React Native migration. Source imports, plugin config, native behavior, and CI must all pass the checks above before completion.