# FinKeep mobile apps (Android & iOS)

FinKeep ships as a Capacitor 6 app that bundles the static Next.js export in `out/`.
The native projects in `android/` and `ios/` are committed with FinKeep branding,
permissions, icons, splash screens and release configuration. Build outputs and
signing secrets are not committed.

## 1. Production configuration (required)

The native app is a static bundle. It talks directly to Firebase (Auth + Firestore)
and calls the hosted Next.js API for AI, reminders and optional billing. Create
`.env.mobile` (git-ignored) from `.env.mobile.example` and fill in **your** project:

```dotenv
NEXT_PUBLIC_API_KEY=...
NEXT_PUBLIC_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_PROJECT_ID=your-project
NEXT_PUBLIC_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_APP_ID=...
NEXT_PUBLIC_API_ORIGIN=https://your-deployed-finkeep.example
```

- These values are embedded in the app bundle. Only public Firebase client keys belong here.
- `NEXT_PUBLIC_API_ORIGIN` must be the public HTTPS origin of your deployed Next.js server.
  The app refuses to call relative `/api` paths from the native WebView.
- On that server set `MOBILE_ORIGINS=https://localhost,capacitor://localhost`
  (comma-separated; `https://localhost` is Android, `capacitor://localhost` is iOS).
  CORS is applied by `src/lib/cors.ts` to `/api/genkit`, `/api/reminders`, `/api/billing` and PayPal checkout endpoints. Native users open the hosted pricing page in a browser and may need to sign in there.
- Deploy `firestore.rules` to the same Firebase project. Enable **Email/Password** in
  Firebase Authentication. The native builds intentionally hide Google popup sign-in
  (popups are unsupported in the WebView); Google sign-in remains available on the web.
- Verify store rules for digital purchases before distributing the app. Paid plan buttons start PayPal Orders v2 checkout directly. Configure `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`, `PAYPAL_WEBHOOK_ID` and optional `PAYPAL_API_BASE` on the server. Subscribe the webhook to `PAYMENT.CAPTURE.COMPLETED`.
- Optional Android push: place `google-services.json` in `android/app/`, set
  `NEXT_PUBLIC_ANDROID_PUSH=true`, set server `REMINDER_SECRET`, and schedule
  `POST /api/reminders` with `Authorization: Bearer <secret>`. Local reminders work
  without FCM.

## 2. Prepare web assets and sync

Node 22 is required.

```bash
npm ci
npm run mobile:prepare
```

This validates `.env.mobile`, runs the static export (`output: 'export'`), and runs
`npx cap sync` to copy assets and plugins into both native projects. Do not run
`next build` for mobile without the export flag; the script handles it.

## 3. Android release APK/AAB

Prerequisites:

- JDK 17 or newer (`JAVA_HOME` pointing to it; JDK 21 is supported by Gradle 8.11)
- Android SDK with `platforms;android-35` and `build-tools;35.0.0`
  (`ANDROID_HOME`/`ANDROID_SDK_ROOT` pointing to it, or `android/local.properties`).

```bash
npm run mobile:android
```

The script builds a signed release and copies artifacts to:

- `mobile-artifacts/FinKeep-<version>.apk` (sideload / direct distribution)
- `mobile-artifacts/FinKeep-<version>.aab` (Google Play upload bundle)

Signing: if `android/keystore.properties` and `android/app/release.keystore` do not
exist, the script generates a local release key and stores its randomly generated
password in `android/keystore.properties`. Both files are git-ignored. **Back them up
securely** - losing them prevents updating an installed app. For Play App Signing or
team keys, provide your own `keystore.properties`:

```properties
storeFile=app/release.keystore
storePassword=...
keyAlias=...
keyPassword=...
```

App details: application ID `com.finkeep.app`, compile SDK 35, target SDK 34, min SDK 22,
version `1.1.0` (versionCode 1). Bump `versionCode` and `versionName` in
`android/app/build.gradle` for each release. Cleartext traffic and Android backups are
disabled (`usesCleartextTraffic=false`, `allowBackup=false`).

### Local/offline preview build (no backend)

If you only want to inspect the bundled UI on a device before supplying Firebase
credentials, export and sync without the validation script, then build a debug APK.
The public landing/pricing/FAQ pages load; sign-in shows the setup screen. This is
**not** a production build:

```bash
npm run build:mobile
npx cap sync android
cd android
gradlew.bat assembleDebug   # android/app/build/outputs/apk/debug/app-debug.apk
```

For a signed release preview without backend credentials, export the static bundle,
sync it, and run Gradle directly with the local release key (the same build that
produced `mobile-artifacts/FinKeep-1.1.0-preview.apk` and `.aab`):

```bash
npm run build:mobile
npx cap sync android
cd android
gradlew.bat assembleRelease bundleRelease
```

These artifacts are labeled `-preview` and still require `.env.mobile` (via
`npm run mobile:android`) to produce a functional production build.

## 4. iOS IPA (macOS + Xcode required)

iOS compilation cannot run on Windows. On macOS with Xcode and CocoaPods:

```bash
npm ci
IOS_TEAM_ID=YOURTEAMID npm run mobile:prepare
IOS_TEAM_ID=YOURTEAMID npm run mobile:ios
```

`mobile:ios` archives the workspace, exports a signed IPA to `mobile-artifacts/ios/`,
and uses automatic signing. Requirements:

- Xcode with an iOS deployment target of 13.0 or later
- An Apple Developer team ID (`IOS_TEAM_ID`); optional `IOS_EXPORT_METHOD`
  (default `app-store-connect`; use `release-testing` for internal TestFlight-style
  builds or `development` for registered devices)
- A registered bundle ID `com.finkeep.app` in the Apple Developer portal
- `npx cap sync ios` runs `pod install`; if you open the project manually, open
  `ios/App/App.xcworkspace` (not `.xcodeproj`)

The Info.plist includes `NSFaceIDUsageDescription`, camera/photo library usage strings
for receipt attachment, `ITSAppUsesNonExemptEncryption=false` (standard HTTPS only) and
the Finance app category. The bundle version is `1.1.0` (build 1); update
`MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` in Xcode for each upload. Upload the IPA
with Apple Transporter or Xcode Organizer.

## 5. Native behavior included

- Branded launcher/adaptive icons, iOS AppIcon, splash screens and brand colors.
- Android back button maps to in-app navigation via `@capacitor/app`; exits at root.
- Safe-area viewport (`viewport-fit=cover` + `env(safe-area-inset-bottom)` navigation).
- Biometric app lock (`DeviceLock`) and local bill reminders; Android push optional.
- Offline Firestore cache only when the user opts into trusted-device mode.
- Native builds validate that an HTTPS API origin is configured before calling the API.
- Forgot-password uses Firebase email reset links; native login uses email/password.

## 6. Before publishing / testing checklist

- [ ] `.env.mobile` filled with the production Firebase project and HTTPS API origin.
- [ ] `MOBILE_ORIGINS` configured on the deployed API server and CORS preflight tested.
- [ ] Firestore rules deployed; Email/Password auth enabled in Firebase.
- [ ] Sign in, create an account, add a transaction, reload the app and verify data sync.
- [ ] Test forgot password, sign out, biometric lock enable/disable, and cancelled biometric.
- [ ] Test offline launch, network recovery, Android hardware back and keyboard resize.
- [ ] Test reminder permission grant/deny and (if enabled) FCM token registration.
- [ ] Capture screenshots/store listings and complete Apple/Google data-safety disclosures.
- [ ] Confirm target API level meets current Google Play requirements before uploading new
      releases (the template currently targets API 34; upgrade AGP/compileSdk if Play
      requires a newer level at submission time).
- [ ] Back up Android signing keys and Apple distribution certificates.
