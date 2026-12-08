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
| Device biometric app lock | expo-local-authentication | Deferred until AndroidX BiometricPrompt implementation and test |
| Lock preference secure storage | expo-secure-store | Deferred; do not treat AsyncStorage as secure storage |
| PDF generation | expo-print | Deferred; native PDF replacement required |
| PDF file persistence | expo-file-system/legacy | Deferred; SAF/files-directory replacement required |
| PDF sharing | expo-sharing | Deferred; Android FileProvider/Share implementation required |
| OTA updates | expo-updates | Removed from product plan; use signed Google Play releases |
| App version metadata | expo-constants | Replace with native BuildConfig/package metadata |
| External links | expo-linking | Use React Native Linking |
| Tab haptics | expo-haptics | Optional; can be reintroduced with a compatible native module |
| Icons | @expo/vector-icons / expo-symbols | Replace with local/native icon mapping |
| Expo app config/plugins | app.config.ts | Remove after native manifest/resources are verified |
| EAS build/update | EAS workflows/config | Replace with Gradle/GitHub Actions |

## Required validation before calling the migration complete
- Search all tracked source/config/workflow files for Expo imports, plugin references, EAS tokens, and expo commands.
- Regenerate and commit pnpm-lock.yaml from the new manifest.
- Run frozen install, TypeScript, unit tests, lint, and Android Gradle assemble.
- Verify APK contents and 16 KB ELF alignment for every packaged native .so.
- Keep legacy app data intact; do not uninstall/clear app data as part of migration.
- Test the resulting APK on a physical Android 16 device before any merge.

## Current limitation
Removing direct Expo packages is a manifest step, not proof of a complete bare React Native migration. Source imports, plugin config, native behavior, and CI must all pass the checks above before completion.