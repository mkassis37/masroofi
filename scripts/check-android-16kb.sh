#!/usr/bin/env bash
set -euo pipefail

APK="${1:-android/app/build/outputs/apk/release/app-release-unsigned.apk}"
REPORT="${2:-artifacts/android-16kb-report.txt}"
SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
BUILD_TOOLS_VERSION="${ANDROID_BUILD_TOOLS_VERSION:-36.0.0}"
NDK_VERSION="${ANDROID_NDK_VERSION:-28.2.13676358}"
ZIPALIGN="${SDK_ROOT}/build-tools/${BUILD_TOOLS_VERSION}/zipalign"
READELF="${SDK_ROOT}/ndk/${NDK_VERSION}/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf"

mkdir -p "$(dirname "$REPORT")"
: > "$REPORT"
fail() { printf 'FAIL: %s\n' "$*" | tee -a "$REPORT" >&2; exit 1; }
[[ -f "$APK" ]] || fail "APK not found: $APK"
[[ -x "$ZIPALIGN" ]] || fail "zipalign not found: $ZIPALIGN"
[[ -x "$READELF" ]] || fail "llvm-readelf not found: $READELF"

{
  printf 'Android 16 KB page-size compatibility report\n'
  printf 'APK: %s\n' "$APK"
  printf 'Build-tools: %s\n' "$BUILD_TOOLS_VERSION"
  printf 'NDK: %s\n\n' "$NDK_VERSION"
  printf 'APK ZIP alignment (all packaged entries):\n'
} >> "$REPORT"
"$ZIPALIGN" -c -P 16 -v 4 "$APK" >> "$REPORT" 2>&1 || fail "APK ZIP alignment check failed; see $REPORT"

mapfile -t LIBRARIES < <(unzip -Z1 "$APK" | grep -E '^lib/[^/]+/[^/]+\.so$' | sort || true)
((${#LIBRARIES[@]} > 0)) || fail "APK contains no packaged native libraries to inspect"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
BAD=0
TARGET_LIBRARY_COUNT=0

printf '\n16 KB ELF alignment (64-bit Android ABIs only):\n' | tee -a "$REPORT"
for library in "${LIBRARIES[@]}"; do
  if [[ "$library" =~ ^lib/(arm64-v8a|x86_64)/ ]]; then
    TARGET_LIBRARY_COUNT=$((TARGET_LIBRARY_COUNT + 1))
  else
    printf 'SKIP %s: ELF 16 KB alignment check applies to 64-bit ABIs (arm64-v8a and x86_64)\n' "$library" | tee -a "$REPORT"
    continue
  fi

  local_file="$TMP_DIR/$(basename "$library")"
  unzip -p "$APK" "$library" > "$local_file"
  mapfile -t ALIGNMENTS < <("$READELF" --program-headers --wide "$local_file" | awk '$1 == "LOAD" { print $NF }')
  ((${#ALIGNMENTS[@]} > 0)) || { printf 'FAIL %s: no LOAD segments found\n' "$library" | tee -a "$REPORT"; BAD=1; continue; }
  for alignment in "${ALIGNMENTS[@]}"; do
    [[ "$alignment" =~ ^0x[0-9a-fA-F]+$ ]] || { printf 'FAIL %s: unparsed LOAD alignment %s\n' "$library" "$alignment" | tee -a "$REPORT"; BAD=1; continue; }
    value=$((16#${alignment#0x}))
    if ((value < 16384)); then
      printf 'FAIL %s: LOAD alignment %s is below 0x4000\n' "$library" "$alignment" | tee -a "$REPORT"
      BAD=1
    else
      printf 'PASS %s: LOAD alignment %s\n' "$library" "$alignment" | tee -a "$REPORT"
    fi
  done
done

((TARGET_LIBRARY_COUNT > 0)) || fail "APK contains no 64-bit Android native libraries (arm64-v8a or x86_64) to validate"
((BAD == 0)) || fail "One or more 64-bit packaged ELF libraries do not meet 16 KB alignment"
printf '\nPASS: APK ZIP alignment and all packaged 64-bit ELF LOAD segments meet the 16 KB check.\n' | tee -a "$REPORT"
