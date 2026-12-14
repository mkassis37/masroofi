# Masroofi — Android Phone Acceptance Test

Target: the owner's personal Android phone only. This is an internal acceptance checklist, not a Google Play release checklist.

## Safety rules
- Use synthetic test records only. Do not enter real financial information during authentication/cloud tests.
- Before starting, create a separate JSON backup and verify that the file opens and contains the expected synthetic test records. Keep the file private and keep the old app and its data intact until the imported records are checked.
- Never test restore against the only copy of valuable data.
- Do not paste OAuth codes, access tokens, session tokens, passwords, or backup contents into issues, chat, or logs.
- Do not claim a test passed unless it was completed on the physical phone and the observed result was recorded.

## Current review gates — do not mark as passed yet

### OAuth
- [ ] Confirm the configured OAuth portal, OAuth server, app ID, redirect URI, and registered deep-link URI match the provider configuration.
- [ ] Confirm the provider's exact `state` contract before changing it. Current client code Base64-encodes the redirect URI as `state`; this is not a random, one-time CSRF value.
- [ ] Confirm callback only accepts the provider's supported response shape. Current callback screen also accepts `sessionToken` directly from a deep link and stores it; verify whether this is an intentional, authenticated provider callback path.
- [ ] Verify a missing, malformed, replayed, or mismatched state is rejected by the provider/backend.
- [ ] Verify canceled login and provider error return the app to a recoverable state.
- [ ] Verify successful login stores the session token through the Android native bridge (Android Keystore-backed AES-GCM), survives app restart, and loads the correct account.
- [ ] Verify logout removes the local native token and subsequent protected requests are rejected.
- [ ] Verify expired/invalid session handling and re-login.
- [ ] Verify no token or authorization code is written to logs.

### Cloud backup — security blocker
- [ ] **BLOCKED until client-side encryption is implemented and reviewed:** current cloud upload sends the raw JSON backup payload; server stores that payload as received. Transport security alone is not end-to-end encryption.
- [ ] Design password-based client-side encryption for cloud uploads, with a versioned envelope and authenticated AES-GCM; never send the password or plaintext to the server.
- [ ] Ensure restore downloads ciphertext and decrypts/validates locally before touching the ledger.
- [ ] Preserve compatibility with existing plaintext cloud backups: detect and warn; do not silently overwrite or auto-migrate them.
- [ ] Verify wrong password, corrupted ciphertext, unknown format, and oversized payload leave local data unchanged.
- [ ] Verify cloud save failure, offline state, and retry behavior.
- [ ] Verify account isolation: one signed-in account cannot read or overwrite another account's cloud copy.
- [ ] Verify restore first creates a readable JSON safety copy and cancellation/failure to save it prevents replacement. This copy is not encrypted; store it securely.
- [ ] Verify preferences sync does not overwrite a newer remote snapshot; test conflict response.

## Single physical-phone test session (after the two review gates are resolved)

Record phone model, Android version, app build/commit, date, and outcome. Use a disposable test account and synthetic data.

### A. Install and launch
- [ ] Install the debug APK over the previous test build if package/signature compatibility permits; otherwise document that a clean install was used.
- [ ] Cold launch, force-stop/relaunch, rotate screen, background/foreground, and reboot.
- [ ] Confirm Arabic RTL layout, English layout, navigation, keyboard behavior, and no crash.

### B. Ledger regression
- [ ] Create cash and bank opening balances.
- [ ] Add debit and credit entries with Arabic and English notes.
- [ ] Add a second bank account; rename it; attempt deletion when used and when unused.
- [ ] Transfer between accounts; verify source decreases and destination increases exactly once.
- [ ] Edit and delete entries; verify balances and totals recalculate.
- [ ] Test multiple currencies and currency-specific opening balances.
- [ ] Test categories, date filters/reports, sorting, and year rollover.
- [ ] Close/reopen the app and confirm every test record persists.

### C. JSON backup and legacy encrypted restore
- [ ] Create a manual JSON backup and confirm it opens as readable JSON. Keep the file private because it is not encrypted.
- [ ] Restore it into a clean test state and compare entries, accounts, categories, currencies, rollovers, and preferences.
- [ ] A wrong password for a legacy encrypted file, damaged ciphertext, unsupported format, or invalid account/entry references must fail without changing data.
- [ ] Corrupt a copy of the JSON or encrypted file; restore must fail without changing data.
- [ ] Cancel the file picker; the app remains usable and data stays unchanged.
- [ ] Restore an older .shtb encrypted backup using its original password; also verify legacy unencrypted JSON compatibility. Compare entry counts, accounts, opening balances, currencies, categories, and dates before relying on restored data.
- [ ] Confirm restore first saves a JSON safety copy of the current ledger. Cancel or fail that save; the original ledger must remain unchanged.
- [ ] Test maximum supported file size and oversized-file rejection.

### D. App lock and lifecycle
- [ ] Enable app lock; background and reopen; verify biometric/device-credential prompt.
- [ ] Test biometric cancellation/failure and device-credential fallback.
- [ ] Test a device with no enrolled biometric if available; lock must not strand the user.
- [ ] Disable app lock and verify normal launch.

### E. Cloud (only after encryption gate passes)
- [ ] Sign in with disposable test account.
- [ ] BLOCKED: do not upload financial records to cloud until client-side encryption is implemented and reviewed.
- [ ] After the cloud-encryption gate passes, verify sign out/in and decrypt the same copy.
- [ ] Restore to a clean test state and compare all records.
- [ ] Wrong password, damaged ciphertext, offline upload/download, and cloud conflict must leave local data intact after cloud encryption is implemented.
- [ ] Verify preferences sync and account isolation.

### F. PDF and export
- [ ] Export a short report and a long report with Arabic, English, mixed digits, and long notes.
- [ ] Confirm multiple pages, no clipped text, readable RTL, and correct totals.
- [ ] Cancel destination picker and verify no crash.
- [ ] Open the exported PDF in a phone PDF viewer.

## Exit criteria
The app is ready for the owner's day-to-day trial only when all applicable sections pass on the physical phone, OAuth and cloud security gates are closed, and no test causes loss or corruption of local data. Record every failure with a redacted log and the exact app commit; never attach real financial records or tokens.
