# Android voice IME foundation

Requires Android Studio or Gradle 8.9+, JDK 17, Android SDK 35, and Android 12+ (API 31) device. Gradle wrapper and SDK are not bundled. Open this directory as a Gradle project; build `:app:assembleDebug` on an authorized machine. No APK was built here.

Install debug APK on your own test device, open Voizy Keyboard, grant microphone permission, enable keyboard in Android Settings, select it, choose a language, tap Speak, review recognized text, and tap Insert. Space/backspace/cancel/switch keys are available. The system's on-device recognizer and installed language pack must support the selected locale. No cloud recognizer fallback or network permission is provided by this app. The system recognition service is a separate trusted dependency. Password/unknown input fields are excluded from voice recognition; changing editor or dismissing keyboard cancels the current session. This is a voice keyboard foundation, not a complete conventional typing keyboard.

Acceptance: compile APK, test all language packs, permission denial, absent recognizer, repeated recording, switch between editors during recognition, password fields, Unicode text insertion, lifecycle cancellation and accessibility. On-device Pashto/Dari availability is not verified.

## Release build
The root `docs/RELEASE-BUILD.md` describes the manual debug and signed APK workflow, Android SDK/Gradle requirements and environment-only keystore configuration. No APK has been produced or installed in this environment.
