#!/usr/bin/env bash
set -euo pipefail

APK="${1:?Usage: bash scripts/smoke-test-android-16kb.sh <x86_64-debug-apk> [report-file]}"
REPORT="${2:-artifacts/android-16kb-emulator-smoke.log}"
PACKAGE="${ANDROID_TEST_PACKAGE:-com.app.myfinancetracker.debug}"

mkdir -p "$(dirname "$REPORT")"
: > "$REPORT"
fail() {
  printf 'FAIL: %s\n' "$*" | tee -a "$REPORT" >&2
  exit 1
}
[[ -f "$APK" ]] || fail "APK not found: $APK"
command -v adb >/dev/null 2>&1 || fail "adb is not available on PATH"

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
[[ -n "$PROCESS_ID" ]] || fail "App process did not start after launcher intent"
sleep 10
PROCESS_ID="$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r' || true)"
[[ -n "$PROCESS_ID" ]] || fail "App process exited during the 10-second startup check"

LOGCAT_FILE="$(mktemp)"
trap 'rm -f "$LOGCAT_FILE"' EXIT
adb logcat -d > "$LOGCAT_FILE"
if grep -E 'FATAL EXCEPTION|Fatal signal [0-9]+ \(' "$LOGCAT_FILE" >> "$REPORT"; then
  fail "Android logcat contains a fatal Java or native crash"
fi
printf 'PASS: emulator reports 16384-byte pages; app installed, launched, and stayed alive for 10 seconds.\n' | tee -a "$REPORT"
