# Release build handoff — 0.3.0

## Current evidence
Configuration and local source tests only. No Electron package, APK, signed binary, notarized release, remote commit or CI run exists. The npm registry DNS lookup failed (`EAI_AGAIN`); no lockfile has been produced. The environment has Node.js 22 and Java but not Windows/macOS runtimes or Android SDK/Gradle. No signing credentials were provided or requested in chat. No Lovable or paid AI calls.

## First build (unsigned development preview)
On an authorized networked machine with Node.js 22, generate and review `pnpm-lock.yaml` using `corepack pnpm install --lockfile-only --ignore-scripts --no-frozen-lockfile`, then review dependencies (`pnpm audit`, inspect versions and licenses), commit the lockfile, `pnpm install --frozen-lockfile`, `pnpm run check`, `pnpm test`. The versions in package.json are pinned direct dependencies, not a complete lock. Confirm support/security of Electron and packaging dependencies before distribution; no audit has run here.

- Windows x64: `pnpm run package:desktop --win --x64` (NSIS executable in dist/).
- macOS on corresponding architecture: `pnpm run package:desktop --mac --arm64` or `--x64` (DMG and ZIP). Unsigned preview may not run under macOS security policy; do not disable Gatekeeper.
- Android: JDK 17, Gradle 8.9, SDK platform 35 and build-tools 35.0.0; from android/ run `gradle --no-daemon assembleDebug`. APK is expected at `android/app/build/outputs/apk/debug/app-debug.apk`. Debug signing is not production signing. No APK path is claimed to exist yet.

## Manual GitHub Actions workflow
After repository creation/access and push, open Actions → Build desktop and Android (manual) → Run workflow. Leave signed_release unchecked for preview. Check the account's included Actions minutes and runner availability **before** triggering; private repo builds may incur charges. No workflow auto-trigger on push. Do not start paid runs without approval. The workflow installs dependencies, runs Node tests, builds desktop on Windows x64 and both macOS architectures, builds Android, verifies signatures in applicable modes, and uploads separate artifacts. It has not been executed. Review action dependencies and pin trusted action commit SHAs before production. Verify labels/runner availability for the account.

## Production signing — existing authorized credentials only
Use encrypted GitHub Actions secrets; never commit certificate files, keys, passwords, or paste them in chat. Supply credentials only from authorized existing accounts. The signed workflow fails if a reviewed pnpm-lock.yaml or required credentials are missing. Credentials may require purchases or account enrollment; none were initiated. Some Windows signing certificates are hardware/cloud-backed and may need a different supported signing integration; the present configuration supports certificate-file based signing.

| Platform | Repository Actions secrets | Verification |
|---|---|---|
| Windows | `WINDOWS_CSC_LINK` (certificate supported by electron-builder), `WINDOWS_CSC_KEY_PASSWORD` | Authenticode signature on NSIS EXE via Get-AuthenticodeSignature |
| macOS | `MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` | Developer ID Application cert, hardened runtime, Apple notarization, codesign/spctl/stapler validation, signed DMG |
| Android | `ANDROID_KEYSTORE_B64`, `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Gradle release APK signing and apksigner verify; keep the existing key for future updates |

Set `VOIZY_SIGNED_RELEASE=true` for local signing with the corresponding electron-builder env variables (`CSC_LINK`, `CSC_KEY_PASSWORD` and Apple variables), or Android `ANDROID_KEYSTORE_PATH` and password/alias variables. Build locally only on compatible OS and with reviewed dependencies. Workflow mode uses temporary Android keystore storage and deletes it after building. Release builds need authorized existing certificates; a self-signed placeholder is not an acceptable production signature. Verify install/uninstall and native microphone, hotkey, permission, target focus, clipboard, script and Android editor lifecycle on actual devices before distribution. Publish SHA-256 checksums of verified artifacts. No automatic updater configured.

References: https://www.electron.build/v26/docs/features/code-signing/ ; https://www.electron.build/v26/docs/notarization/ ; https://developer.android.com/studio/publish/app-signing

### v0.4.0 verification

The source adds realtime streaming with the pinned `ws` production dependency. Regenerate and review `package-lock.json` on a network-enabled authorized environment before signed release. The local attempt to resolve npm dependencies returned EAI_AGAIN; native packaging commands returned `electron-builder: not found`, and Android build returned `gradle: command not found`. No binaries or signatures exist from this attempt. The build workflow remains manually triggered; remote setup and signing credentials are not implied by this source package.

Current build path uses pnpm; historical npm attempts above are retained as evidence. Enable pnpm via Corepack on a network-enabled Node.js 22 host.
