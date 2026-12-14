#!/usr/bin/env bash
set -euo pipefail

APK="${1:?Usage: bash scripts/smoke-test-android-16kb.sh <universal-phone-apk-with-x86_64> [report-file]}"
REPORT="${2:-artifacts/android-16kb-emulator-smoke.log}"
PACKAGE="${ANDROID_TEST_PACKAGE:-com.app.myfinancetracker}"
LAUNCH_PID=""

mkdir -p "$(dirname "$REPORT")"
: > "$REPORT"
fail() {
  printf 'FAIL: %s\n' "$*" | tee -a "$REPORT" >&2
  exit 1
}
[[ -f "$APK" ]] || fail "APK not found: $APK"
command -v adb >/dev/null 2>&1 || fail "adb is not available on PATH"

LOGCAT_FILE="$(mktemp)"
APP_LOGCAT_FILE="$(mktemp)"
trap 'rm -f "$LOGCAT_FILE" "$APP_LOGCAT_FILE"' EXIT
capture_diagnostics() {
  adb logcat -d > "$LOGCAT_FILE" 2>/dev/null || true
  printf '\nRecent Android logcat:\n' | tee -a "$REPORT"
  tail -n 100 "$LOGCAT_FILE" | tee -a "$REPORT"
  if [[ -n "$LAUNCH_PID" ]]; then
    (adb logcat -d --pid="$LAUNCH_PID" > "$APP_LOGCAT_FILE" 2>/dev/null || true)
    printf '\nApplication logcat for PID %s:\n' "$LAUNCH_PID" | tee -a "$REPORT"
    tail -n 400 "$APP_LOGCAT_FILE" | tee -a "$REPORT"
  fi
  printf '\nAndroid crash buffer:\n' | tee -a "$REPORT"
  (adb logcat -b crash -d 2>&1 || true) | tail -n 200 | tee -a "$REPORT"
  printf '\nApplication process exit history:\n' | tee -a "$REPORT"
  (adb shell dumpsys activity exit-info "$PACKAGE" 2>&1 || true) | tail -n 120 | tee -a "$REPORT"
  printf '\nActivity stack:\n' | tee -a "$REPORT"
  adb shell dumpsys activity activities 2>&1 | tail -n 80 | tee -a "$REPORT" || true
}

printf 'Android 16 KB emulator smoke test\nAPK: %s\nPackage: %s\n' "$APK" "$PACKAGE" | tee -a "$REPORT"
PAGE_SIZE="$(adb shell getconf PAGE_SIZE | tr -d '\r' | tail -n 1)"
printf 'PAGE_SIZE=%s\n' "$PAGE_SIZE" | tee -a "$REPORT"
[[ "$PAGE_SIZE" == "16384" ]] || fail "Expected 16 KB page size 16384, got: $PAGE_SIZE"

adb install -r "$APK" 2>&1 | tee -a "$REPORT"
adb logcat -c
adb shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1 2>&1 | tee -a "$REPORT"

PROCESS_ID=""
for attempt in $(seq 1 30); do
  if PROCESS_ID="$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r')" && [[ -n "$PROCESS_ID" ]]; then
    break
  fi
  sleep 1
done
if [[ -z "$PROCESS_ID" ]]; then
  capture_diagnostics
  fail "App process did not start after launcher intent"
fi
LAUNCH_PID="${PROCESS_ID%% *}"

sleep 10
adb logcat -d > "$LOGCAT_FILE"
PROCESS_ID="$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r' || true)"
if [[ -z "$PROCESS_ID" ]]; then
  capture_diagnostics
  fail "App process exited during the 10-second startup check"
fi
adb logcat -d --pid="$LAUNCH_PID" > "$APP_LOGCAT_FILE"
if grep -E 'FATAL EXCEPTION|Fatal signal [0-9]+ \(' "$APP_LOGCAT_FILE" >> "$REPORT"; then
  capture_diagnostics
  fail "Android logcat contains a fatal Java or native crash"
fi
printf 'PASS: emulator reports 16384-byte pages; app installed, launched, and stayed alive for 10 seconds.\n' | tee -a "$REPORT"
