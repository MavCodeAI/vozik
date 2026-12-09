# Acceptance — 0.3.0 development preview

| Capability | Evidence | Remaining acceptance |
|---|---|---|
| Language selection, RTL editor | Source, language hint tests | Native speaker benchmarks, mixed-script visual tests |
| Cloud audio/chat, discovery | Mock transport tests | Authorized live model calls and task compatibility |
| Local ASR/chat integration | Real HTTP fixture tests on ephemeral loopback ports | Actual model servers, no-network quality/throughput |
| Routing and no paid fallback | Unit tests | Provider pricing/capability validation, multi-cloud profile UI |
| Smart writing and translation | Prompt assembly/fixture tests | Factual fidelity, native translation evaluation |
| Dictionary | Unicode, validation, non-cascade tests | OS persistence/runtime tests |
| Recording, file import, cancellation | Source syntax | Actual mic permissions, hidden-window timing, audio formats, stop/cancel |
| Floating indicator and global hotkey | Source syntax | Windows/macOS focus, hotkey collisions, tray lifecycle; real waveform not implemented |
| Native paste | Source syntax; malformed target rejection | Windows window/clipboard tests, macOS accessibility and application focus; precise editor target not guaranteed |
| Light UI | Source/ID consistency | Electron visual/runtime accessibility and RTL acceptance |
| Source launchers | Bash syntax | Clean Windows/macOS machines, PowerShell execution, actual Electron launch |
| Android IME | Java language mapping 6 assertions | SDK build, APK, device permissions, installed recognition packs and lifecycle |
| Git history | Local commits, archive/bundle | Remote repo creation, authorization, push, CI |
| Production packaging | electron-builder, signing config, workflow YAML, static signing gate tests | Actual build, dependency lock/audit, signed platform installers, update integrity, notarization |
| Live incremental transcription | PCM WAV segmentation, bounded serial queue, dictionary, local HTTP fixture and cancellation/focus-failure tests | Real microphone and ASR runtime, native clipboard/focus tests, token-level streaming and editor corrections not implemented |

## Blockers observed
- `npm view electron@39.0.0 version --fetch-retries=0 --fetch-timeout=5000` failed with `EAI_AGAIN registry.npmjs.org`; Electron not installed, dependency lockfile not generated.
- Linux container only; no Windows/macOS native execution, no Android SDK/Gradle/ADB found. Java mapping is not an Android build.
- No authorized live AI key or installed local speech model provided. No provider charges incurred.
- GitHub target not accessible; creation not exposed by available connection. No remote push.
- First HTTP fixture run collided with an occupied local port (8080); fixed by validating configurable loopback ports and allocating ephemeral fixture ports. Previous final test run passed all 24; 0.3.0 passes 38 tests, including three real loopback fixture integrations.

## Device verification checklist
- Windows/macOS: start clean install; verify exact Electron version/security, microphone permission grants and denial, tray, global shortcut and conflicts, record/cancel/limit behavior, no unintended network, RTL display, target application focus, Unicode paste, closed/moved target, clipboard disclosure, keyboard navigation and quit. Test multiple windows in same app and do not claim exact target integrity on macOS.
- ASR: use consented clips, at least 30 each for Pashto and Dari plus Urdu/Arabic/English; compare human references using WER/CER, native script, code-switching, hallucination, latency, cost. No measured scores yet.
- Cloud/local: run approved model discovery and one request at a time; validate actual supported formats and pricing; disconnect network for local-only verification. No silent paid fallback.
- Android: see android/README.md.
- Release: generate lockfile, security audit, build signed installers, verify clean machine install, test update signature, publish checksums. No production release claim before these gates. For live sessions, also test silence, quiet speakers, fast speech, phrase boundaries, latency, queue overflow, stop/cancel, focus change, sensitive fields, and clipboard formats.
