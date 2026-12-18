# Cycle Tracker

A local-first menstrual cycle tracker for iOS and Android built with Expo, React Native, TypeScript, and SQLite.

## Features (v1)

- Cycle predictions: next period, estimated ovulation, and fertile window
- Period logging: start date, end date, and notes
- Daily symptom tracking: flow, symptoms, mood, and notes
- Calendar with logged/predicted period days and symptom markers
- Insights charts: cycle length trend, symptom frequency, and mood summary
- Local reminders: period reminder and daily log reminder
- App lock using device biometric/passcode
- Encrypted `.mtbackup` export and restore via native file picker
- English only, local-only storage, no account/cloud sync

## Getting started

Prerequisites:

- Node.js 20+ (Node 22 LTS recommended)
- npm
- Expo CLI (installed locally with the project)
- iOS Simulator/Xcode (macOS) or Android emulator/device for native testing

Install dependencies:

```bash
npm install
```

Start Expo:

```bash
npm start
```

Then press `i` for iOS, `a` for Android, or scan the QR code with Expo Go.

> Native features such as SQLite, notifications, biometrics, document picker, and sharing require a device/simulator. Expo Go may not support every production config plugin; use a development build if a module is unavailable.

## Useful commands

```bash
npm run typecheck
npx expo install --check
npx expo prebuild
```

To verify JS bundling without launching a device:

```bash
npx expo export --platform ios --platform android --output-dir .expo-export
npx expo export --platform web --output-dir .expo-export-web
```

Web is supported as a convenient preview target. On native, data is stored in SQLite; in the browser, the same repository API uses a `localStorage`-backed adapter. Native-only features such as biometric app lock, local notifications, native document picking, and sharing are best tested on iOS/Android.

## Project structure

```text
app/                         Expo Router screens (tabs, modals, onboarding, backup, restore)
src/components/              Shared UI components
src/db/                      SQLite client/schema/repositories plus web localStorage adapter
src/features/backup/         Restore/merge logic
src/features/data/           React context for app data
src/features/lock/           App lock gate and hook
src/features/reminders/      Local notification scheduling
src/lib/                     Date, prediction, crypto/backup, and constants
src/theme/                   Design tokens
src/types/                   Shared TypeScript types
```

## Encrypted backups

Backups use a `.mtbackup` JSON envelope containing:

- AES-256-GCM encrypted data
- PBKDF2-SHA256 key derivation with a random salt and 210,000 iterations
- Format/schema versions for forward compatibility

Important:

- The password is never stored anywhere; a forgotten password cannot be recovered.
- Keep the backup file and password in separate places.
- Restore offers **Overwrite** (replace local tracker data) or **Merge** (imported data wins on conflicts).
- By default, restore keeps local settings. You can opt in to applying backup settings during merge.
- App lock remains active on this device after restore; a locked device can always disable app lock from the lock screen.

## Privacy & safety

- All health data is stored locally in SQLite on the device.
- No analytics, accounts, or cloud sync are included.
- Delete all data is available in Settings.
- Predictions are estimates, not medical advice or contraception guidance.

## Notes

- Dates are stored as `YYYY-MM-DD` to avoid timezone drift.
- Default cycle length is 28 days; default period length is 5 days.
- The fertile window estimate is ovulation minus 5 days through ovulation plus 1 day, with ovulation estimated as 14 days before the next period.

## Bundle identifiers

Update these in `app.json` before publishing:

- iOS: `com.example.cycletracker`
- Android: `com.example.cycletracker`
