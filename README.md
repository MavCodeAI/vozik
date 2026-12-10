# Voizy Pro 0.5.0 — independent development preview

Multilingual voice typing and writing workspace for Windows and macOS, with an Android IME foundation. No upstream Voizy source, assets or installer scripts were copied. Upstream package metadata declared MIT, but GitHub detected no license and no root LICENSE file was found on 2026-12-09. Reuse is deferred until permission is confirmed. Name and licensing of this new independent source remain owner decisions before distribution.

## Desktop quick start

Install Node.js 22+ from nodejs.org. Extract this source archive; on Windows open `START.bat`, on macOS open `START.command` (or `bash START.command` in Terminal). These launchers install dependencies, run source tests and launch Electron. They are **not** signed standalone installers, do not install Node.js automatically, and require initial network access. If Windows blocks PowerShell scripts, review the script and use the terminal commands below; do not disable system security globally.

```sh
corepack enable pnpm
pnpm install --no-frozen-lockfile
pnpm run check
pnpm test
pnpm start
```

The npm registry was unreachable in the development environment, so no dependency lockfile, Electron runtime, dependency audit or packaged build is claimed. Generate and review the lockfile in an authorized networked environment, then use `pnpm install --frozen-lockfile`. Review dependency security before release.

## Workflow

1. Choose source language: Pashto, Dari (ASR hint `fa`), Urdu, Arabic, English or auto. Choose the provider and a compatible model ID. Model catalog IDs do not guarantee language or task capability.
2. Record manually, import audio, or press Ctrl/Command + Alt + Space in the destination application. A non-focus floating indicator is intended to show during recording; its bars are decorative, not audio amplitude. Press the same shortcut to stop. Recording is limited to 120 seconds and 24 MiB.
3. Choose Transcribe. For cloud operations explicitly tick consent for each operation, including catalog lookup. For local operation use a compatible local model server. Review the transcript and correct its script and facts if needed.
4. Optionally choose a writing mode (smart writing, translation, official letter, prompt builder, media editing) and output language. Translation requires an explicit target. Process text, review, optionally apply the local dictionary.
5. Copy manually or choose Paste into captured app after starting via the shortcut. Native paste replaces the clipboard, consumes the captured target and sends a standard paste key only after checking foreground focus. Windows checks the captured window handle and PID; macOS checks application PID, not the precise document/field. Permissions, target focus, and timing can still prevent or misdirect a paste. Confirm the destination before use; do not use in sensitive fields. Live phrase insertion is described below; no word-by-word interim rewrite or guaranteed exact editor-field identification is implemented. Linux supports the intended editor only, not native insertion.

## Live dictation (experimental)

- Select a compatible speech model and source language. Enable **Live dictation**. For a cloud session separately tick the one-session consent (up to 40 requests, possible charges). No cloud consent persists across sessions. Local-only routing uses the local model server.
- Press Ctrl/Command + Alt + Space in the target application; this captures its foreground window on Windows or app PID on macOS. The main window stays out of focus. Alternatively use Record inside Voizy to preview without external insertion.
- A Web Audio PCM capture generates standalone 16 kHz mono PCM WAV segments, using a simple amplitude/pause heuristic: ordinarily 2–5 seconds, final short speech flushed on Stop. Completely quiet segments are skipped. A serial queue sends finalized segments, applies the saved dictionary and appends text to the workspace. Native paste is attempted only into the captured foreground destination without stealing focus. Word boundaries may be cut and the model may take longer than the audio segment; this is **phrase-level incremental dictation, not a realtime token stream**. No earlier text is rewritten.
- If the destination changes or the clipboard contains non-text formats, external insertion stops and the transcript remains in the editor. Clipboard restoration after successful paste is best effort; a failed or uncertain paste may leave dictated text in the clipboard. The same application/window may contain another editor field; do not use in sensitive fields. A focus race is still possible. Stop finishes queued phrases, Cancel prevents pending responses from triggering new insertions; already inserted text cannot be undone and a native paste already in progress may complete. An in-flight ASR request may finish after cancellation. Sessions stop after 120 seconds, 40 segments, backlog overflow, or failure; unprocessed audio may be lost. No retries, no automatic paid fallback.
- Windows/macOS native insertion, microphone runtime, timing, ASR quality, and clipboard behavior remain unverified on actual devices. Linux can use workspace preview if Electron is installed. No model/server embedded.

## Packaging and signing

See [Release build guide](docs/RELEASE-BUILD.md). A manually triggered GitHub Actions build workflow prepares Windows x64 NSIS `.exe`, macOS Intel/Apple Silicon `.dmg`/`.zip`, and Android debug or release `.apk`. Production mode requires a reviewed lockfile and authorized signing credentials; checks require Windows Authenticode, macOS app signing/notarization and DMG signing, and APK signature verification. Build configuration is source-only; no installer, APK, signing or notarization has run in this environment. No automatic or paid build was started.

## AI and offline

- OpenAI and Groq speech/chat adapters; OpenRouter chat adapter. No claims of live provider verification or of free access.
- Local speech: OpenAI-compatible transcription server listening at `127.0.0.1:8080` by default; must support `/v1/audio/transcriptions`. Local chat: Ollama or compatible server on `127.0.0.1:11434` with `/v1/chat/completions`. Model discovery expects `/v1/models`. Ports can be changed; host is fixed to IPv4 loopback. Install licensed models/server separately. No embedded model weights, downloads or inference runtime included. A local server is trusted to process data locally; configure it not to proxy to the cloud.
- Manual uses the first eligible configured profile; Automatic/Balanced prefer local; Quality uses configured ranking (UI ranks primary above alternate); Offline allows local only; Free-labelled allows local or explicitly consented OpenRouter `:free` model. A free label is not a price guarantee. One chosen request only, no auto retry or fallback. UI supports one primary and one alternate local model per task. Quality ranking is user/configuration preference, not a benchmark.
- Keys, audio, text are held in session memory; dictionary is stored locally in Electron userData. No account or required backend. No automatic upload. Provider retention/charges still apply when authorized. Dictionary uses literal Unicode-aware replacements with no cascades.

## Android foundation

See `android/README.md`. Android 12+ on-device recognition only, explicit insert into current editor after preview, no internet permission in this app, no cloud fallback. Full APK build, language availability and device tests remain pending.

## Verification

- Node v22.16.0 / npm 10.9.2, `npm run check`, 38 Node tests passed (35 unit/static, 3 real loopback HTTP fixture integrations). Mock responses and fixture servers do not establish ASR or model quality.
- Android pure-Java language mapping: 6 assertions passed using `javac` and `java`; Android SDK classes were not built.
- `bash -n START.command` and `git diff --check` passed. No Lovable or paid AI requests.
- `docs/ACCEPTANCE.md` records blockers and device acceptance checklist. `docs/TEST-RESULTS.txt` records actual outputs.

## GitHub handoff

The authorized target is `MavCodeAI/vozik` (public). Preserve local history by cloning the companion Git bundle (not by reinitializing the source ZIP). The full source import and Windows build must be verified separately:

```sh
git clone -b main Vozik-main.bundle voizy-pro
cd voizy-pro
git remote set-url origin https://github.com/MavCodeAI/vozik.git
git push -u origin main
```

If remote commits already exist, reconcile before pushing; never force push blindly. Never commit secrets. Manually triggered source-check and packaging workflows are included, not run or billed.

## v0.4.0 — realtime streaming preview

In Voice settings select **Live dictation → Realtime streaming**, then OpenAI with model `gpt-live-transcribe` or a compatible local WebSocket service (the ASR port is used; `ws://127.0.0.1:<port>/v1/realtime?intent=transcription`). The ordinary local HTTP speech server and other existing providers continue to use the phrase mode. A local realtime model/server is not bundled. For OpenAI, enter your own key and explicitly allow cloud speech for this session. No automatic cloud fallback or background connection. Free/offline policy refuses cloud realtime. Current reference: https://developers.openai.com/api/docs/guides/realtime-transcription

The microphone worklet emits 100 ms 24 kHz mono PCM frames into a bounded IPC queue. The client listens for delta events before a manual turn commit, and commits on pauses or eight-second intervals; the final response replaces the provisional text in the read-only live editor. Finalized turns are inserted in commit acknowledgement order. Deltas need not align with complete words; exact language accuracy/latency depends on the configured model. No blind deletion or replacement is attempted in another application's editable control. The floating 12-bar signal envelope is calculated from microphone sample buckets, not a decorative animation. If the user cancels, already delivered text and a native paste already in flight cannot be undone. If focus changes, clipboard contains non-text formats, the socket fails or the audio queue overloads, the client fails closed instead of continuing silently. A window/app identity is not an individual editable field; do not move the cursor or switch text fields within that window during insertion. Clipboard restoration is best effort, not atomic; a paste with uncertain delivery is retained for review. A final residual turn shorter than 100 ms may not be committed.

### Verified locally

- `npm run check` and `npm test`: 51 Node tests passed, including ordering, provisional/final correction, duplicate events, consent, queue limits, sample envelope, worklet frame/flush and clipboard safeguards.
- `node scripts/realtime-loopback.cjs`: real WebSocket connection to a synthetic loopback protocol fixture, verified 24 kHz frames, pre-commit Pashto-script delta and corrected final. Requires Python and the `websockets` library. No AI service or microphone hardware was used in this test.
- `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`: failed with EAI_AGAIN resolving registry.npmjs.org. The new pinned `ws` dependency and Electron dependencies could not be downloaded, so the lockfile remains absent. The authenticated OpenAI socket path was not executed.
- `npm run package:desktop -- --win --x64` and `--mac --arm64`: attempted, failed because electron-builder was unavailable. `gradle --no-daemon assembleDebug` failed because Gradle was unavailable. No signed or unsigned installer/APK produced. No paid API calls, Lovable usage or remote Git push.

Before release: install and audit locked dependencies on an authorized network, exercise real microphone and native insertion on Windows/macOS, measure end-to-end latency and accuracy with authorized Pashto/Dari audio, build Android APK and test its on-device recognizer, and use the existing manual signing workflow with authorized certificates. Do not distribute this prototype as a signed or production-tested application.

## Windows one-click local build (unsigned)

On Windows x64, extract the source archive and double-click `BUILD-WINDOWS.cmd`.
Internet access is required. Node.js 22+ is required; the script offers to install
Node.js LTS through Windows Package Manager if missing. It installs dependencies,
checks JavaScript syntax, runs the tests, and attempts to create
`dist/voizy-windows-setup.exe`. It stops on failure and does not claim a successful
installer unless the file exists after a successful build. The separate
`Voizy-Pro-Windows-Build-Launcher.exe` contains the same source and runs this
script after extracting to a new local cache folder. The launcher is unsigned and
is **not** the finished Voizy Pro installer. Neither launcher nor desktop app has
been executed on Windows in the Linux build environment. No AI keys are embedded.

### pnpm migration (Windows launcher)
Pinned pnpm 10.11.0 via Corepack, hoisted node_modules for Electron packaging, and only Electron dependency lifecycle scripts allowed. Launchers create project-local Corepack shims without requiring global shim installation. Use `pnpm-lock.yaml` when available; initial unsigned source builds resolve dependencies if it is absent. Signed CI requires a reviewed committed lockfile. The registry DNS failure also prevents Corepack from downloading pnpm here. No pnpm lockfile or packaged Electron installer is claimed. Historical test results above retain their original npm commands.

### Windows distribution (release candidate)

For developers, the Windows release workflow uses pnpm, builds the NSIS setup and a portable ZIP, verifies a SHA256-checked ZIP installation, and launches the installed executable in an isolated smoke mode. A version tag creates a **draft unsigned preview**, not a public production release. Manual runs upload artifacts only. Review the generated pnpm lockfile and commit it before production release. Do not trigger potentially billable Actions without authorization.

For end users, download the prebuilt setup from a published release (no Node, npm or pnpm needed). Alternatively download the portable ZIP and its `.sha256` file, and run the inspected local `scripts/install-release-windows.ps1 -Archive <zip> -ChecksumFile <sha256>` in PowerShell. `-Version vX.Y.Z` downloads a pinned published release from the MavCodeAI repository if publicly accessible. For a private repository, download the assets after signing in to GitHub and use local files. No published Voizy Pro release exists yet; these commands require real build artifacts. SHA256 verifies integrity, not publisher identity. Unsigned builds are previews.

## Alternative Windows CI (AppVeyor)

If GitHub Actions is unavailable, use the [AppVeyor Windows preview guide](docs/APPVEYOR-WINDOWS.md). Only activate an eligible free plan. No automatic release deployment is configured.


## v0.5.0 — streamlined dictation dashboard

Independent implementation inspired by the public Voizy workflow, not a source or asset copy. Home, History and Settings use a compact dark dashboard. Settings accepts one Groq key, encrypted at rest when the OS keychain is available; otherwise it is memory-only. No key is returned to the renderer. Explicit session consent is required before speech or optional cleanup/translation calls. No paid fallback or automatic retries. Groq quick mode uses the documented Whisper Large v3 Turbo and optionally GPT-OSS 20B for clean, Roman Urdu or English output. Advanced providers and the existing writing workspace remain accessible under Settings. The listening island has a sample-derived waveform, timer, cancel, finish and dashboard controls. Shortcut starts finalized phrase dictation; safe native insertion checks window/application focus. It does not blindly rewrite text already inserted. History and statistics cover the retained last 300 completed dictations; history can be disabled or cleared. No raw audio is stored by the dashboard.

Verification: 57 source tests and real Electron Linux dashboard-check (isolated fixture key, navigation, storage, no-consent gate) passed. Actual Groq/Gemini calls, Windows microphone and native insertion, exact word-by-word correction, and production signing remain unverified. Optional Gemini audio refinement from the reference is not included. The earlier release remains available.

Run the isolated dashboard test with `electron . --voizy-dashboard-check` in an appropriate desktop environment. Do not use a real key in tests.


## v0.6.0 — Windows Computer Control (beta)

Computer Control is a separate page and a separate voice shortcut, Ctrl+Alt+Shift+Space. Enable once per running app session, with Automatic (supported commands run without repeated prompts) or Review (one short-lived approval for the complete plan). Ctrl+Alt+Shift+Esc stops control, invalidates pending plans and prevents subsequent steps; already started OS actions cannot be undone. Control cannot enable if that emergency shortcut fails to register. Control is Windows-only; normal dictation remains independent.

Supported commands: open Chrome, browser, Notepad, Calculator, File Explorer, Settings, Paint, YouTube, WhatsApp Web; open Downloads, Documents, Desktop, Pictures or Home; search Google/YouTube for a query; volume up/down/toggle mute; take a primary-display screenshot (saved locally to Pictures/Voizy Screenshots). Combine at most five fully validated commands with then, پھر, phir or semicolons. Typed commands work without a cloud provider. Voice commands require the saved Groq key and session speech consent; they are transcribed only after explicit finish, with timeout/cancel discarding the recording. No LLM-generated shell scripts, unrestricted agent access, file deletion, security-setting changes, sending messages, purchases, or remote screen uploads. No arbitrary browser click/typing or general autonomous task completion. Only fixed allowlisted actions are accepted. Cloud charges may apply to voice ASR; no automatic paid fallback.

Verification: source tests and isolated Linux Electron navigation, key and disabled-control checks; Windows-specific adapters are tested with fixtures, not on a real Windows device. Actual microphone, Groq ASR, Windows shortcut registration, volume keys, screenshot and native app launch require device acceptance. Unsigned preview installer.

## v0.6.1 — simple keyboard shortcuts

Settings contains two editable shortcut fields: Voice typing and Computer control. Press a combination or type it, then Save shortcuts. Both are saved locally and restored on restart. Duplicate, unavailable and reserved emergency shortcuts are rejected without replacing the previous working bindings. Restore defaults is available. The emergency stop shortcut remains fixed. Existing features and layout are retained.


## v0.7.0 — hands-free dictation commands

Settings → Voice commands: enable or disable, customize and save four distinct phrases (at least two words each). Defaults: Voizy Stop, Voizy Cancel, Voizy Pause, Voizy Resume. Use these during Groq quick live dictation, speaking each phrase separately after a brief pause. Commands match only whole recognized ASR segments, before cleanup, translation, dictionary processing or native insertion. Case and punctuation are ignored, not arbitrary words or fuzzy matches. Mixed sentences remain dictation rather than commands. Pause suppresses output while the microphone and Groq speech processing continue so Resume, Stop and Cancel remain available. Stop finishes, Cancel stops without saving the session to history; previously inserted text is not undone. A terminal command blocks later queued segments and no further transcription calls are made for them. Existing recording duration and segment limits still apply. No always-on microphone or wake word outside an active dictation. No extra provider or model call for detection. Not supported in advanced realtime, file transcription or computer-control recordings.

Verification: 79 source tests, including exact matching, custom Unicode phrases, persistence, disabled mode, pause/resume, terminal stop/cancel, short segmentation and cancellation; isolated real Linux Electron settings and persistence check. Real microphone recognition, mixed-script recognition and Windows native typing still need device acceptance. Unsigned Windows beta installer.

## Vozik v0.8.0 — renamed voice assistant preview

Vozik is the new display name. The existing app ID and package identity are retained; on first startup the app uses a known existing local profile if one exists rather than replacing its data. NSIS is per-user, one-click, with desktop and Start Menu shortcuts, Vozik uninstall display name and retained app data. Settings > Uninstall Vozik opens the operating system’s Installed apps screen; removal remains an explicit OS action. Actual in-place upgrade and uninstall on Windows still require testing.

Home presents Dictate, Talk and Control. Activity statistics are collapsed and output language is configured once in Settings. Talk uses the existing Groq key for voice-to-text and text conversation (bounded 10-turn session with six prior turn pairs retained). It has a typed fallback, silence detection, a ten-second idle listen limit, and half-duplex spoken replies with microphone capture stopped before playback. It only resumes listening following a spoken voice reply, never in the background or after the session is ended. Conversation context is memory-only. The assistant cannot perform desktop actions from chat. Computer control remains explicitly scoped to known supported actions, with easier phrases and automatic speech end detection; no unrestricted agent or shell.

Local installed voices are preferred; optional cloud speech replies require separate session authorization. Groq Orpheus supports English and Arabic. Optional Azure Speech (resource region and key) supports Urdu; the key is session-only, never persisted. No automatic paid fallback and no provider calls in tests. Local Nastaliq fonts are used if installed; no font bundled. The four customizable dictation voice commands from v0.7.0 are included.

Verification: 86 source tests and isolated Linux Electron UI/lifecycle/consent checks. TTS and ASR provider tests use fixtures, not real credentials. Actual Windows install, uninstall, native shortcuts, real microphone, speech quality, long sessions and screen-aware automation are not accepted. Unsigned preview, not v1.0 production.


## Vozik 1.0.0-beta.1 — integrated voice-first preview

The primary Home actions remain Dictate, Talk and Control. Voice preferences, local models and activity are tucked away. A shared microphone configuration and turn detector support capture workflows. Existing phrase dictation, realtime provider adapter, voice commands, conversation, and allowlisted computer commands are retained.

New: bundled Noto Nastaliq Urdu (Fontsource 5.3.1, SIL OFL-1.1; license included with dependency), user-approved dictionary corrections, optional local-only quick Dictate/Talk/Control using configured loopback OpenAI-compatible speech/chat services (models not bundled; no automatic cloud fallback), and opt-in memory-only recovery for failed quick dictation WAV phrases (at most eight; no automatic retries or pasting). Recovery does not cover every queued phrase or crash/restart. Offline quick modes use native output; advanced provider configurations remain separate. Optional Hey Vozik listener uses only the configured local speech server, armed explicitly for up to 60 seconds and six recognized utterances; exact standalone phrase opens Talk. Not always-on hotword detection. Talk can interrupt playback with its button; no simultaneous acoustic barge-in. Screen analysis uses a local primary-display preview and explicit single-use send to Groq vision (qwen/qwen3.8-27b), with expiry; no screen uploads in offline mode or autonomous action execution. Existing fixed computer commands remain bounded; general UI automation is not included.

Desktop improvements: original branded tray/window and NSIS icons, single-instance startup, optional Windows login startup, manual release-page update check, retained installer identity and uninstall path. No unattended update execution or code signing. Actual Windows installer upgrade/uninstall, real hardware, Groq/Azure/local runtime quality, screen analysis, wake recognition and long sessions require device/provider acceptance. Tests are source/fixture tests plus actual Linux Electron runtime checks, not Windows acceptance.


## Vozik 1.1.0-beta.1 — approved signature workspace

Premium warm-white (#F7F7F4), white, soft-black (#222420) and subtle sage (#DCE8D8) replace the prior dark-blue dashboard. Home has one visible primary microphone and explicit Write / Ask / Act modes; History and Settings remain accessible. The original task-specific backends, shortcuts, stored preferences, history, recovery and dictionary are retained. A common workspace coordinates mode selection, active state, and connection setup. Separate underlying capture adapters remain where necessary (not a rewritten single ASR engine).

The first cloud action prompts for a key and session consent in context, with optional local microphone-access test, and resumes the original intent after approval. External native dictation instead asks the user to return to the destination and press the shortcut again, avoiding stale-focus paste. Contextual writing and import reuse configured quick providers; no auto-pasting of imported or edited text. Settings groups: General, AI & Voice, Privacy & App; advanced provider tools remain available. The primary workspace supports Urdu labels and RTL with bundled Nastaliq; advanced forms and some notices remain English.

Signature island: compact focus-preserving window, real waveform, timer, finish, hover controls, pause, processing/speech/completion/error states, bottom-center default, drag position remembered and clamped. Voice reply interruption uses an explicit button. Error state opens the workspace for review; the user can explicitly expand a local preview of finalized dictation or the conversation reply. No new background microphone listening, unrestricted desktop agent, extra cloud charges or automatic retry. Actual Windows multi-monitor/drag/focus behavior, mic, ASR/TTS, installer upgrade and full usability still require on-device testing. Release remains unsigned beta.

### 1.1 final UX audit (source maintenance)

The voice workspace now shares a main-process admission gate for session startup and one-shot AI operations, including recovery, so asynchronous setup cannot overlap an active or retiring voice operation. Emergency stop invalidates pending starts, and the renderer checks its capture generation before continuing delayed microphone setup. The existing provider-specific capture adapters remain separate. The Urdu interface includes the static advanced settings, permission descriptions, core controls and island, with reversible English/Urdu switching and unchanged user text. Some dynamic provider errors, formatted statistics and OS-owned dialogs remain English. Linux Electron acceptance tests verify the palette, onboarding, consent, navigation, bilingual static controls, session exclusion and preview reset. Native Windows microphone, focus, paste, multi-monitor and installer acceptance are not established by these tests. No real API calls or new paid resources were used.


## 1.1.1-beta.1 — session and localization maintenance

The shared renderer microphone coordinator owns capture across phrase, live, realtime and setup-test paths. A canceled delayed microphone acquisition stops its returned tracks; stale completion cannot release a newer lease. The main admission gate remains in place. Emergency stop closes active live/realtime sessions; cancel during finalization prevents later delivery wherever the existing provider permits cancellation (already inserted text cannot be undone). Window release no longer forces focus. Dynamic Urdu feedback now includes known provider errors, IPC error wrappers, history counts, recording/model result counts and common recovery/command messages. Unknown provider/OS diagnostics and user/model content are not translated. The approved palette, primary layout and capsule are unchanged. Separate provider protocols remain necessary; no claims of native Windows microphone, focus, install, live ASR/TTS or usability acceptance are made. No new paid service or real provider test call.

## 1.2.0-beta.1 — multilingual and commercial foundations
Updated Electron 45.7.0 and packaging dependencies. Auto-detect remains default; contextual translation supports English, Urdu, Arabic, Pashto and Dari/Persian. Mixed-language writing preserves native scripts in its prompt; real ASR accuracy remains unmeasured. Optional Azure Pashto and Persian voices require explicit authorization; Persian is not a native Dari voice. Offline benchmark scoring uses authorized reference/hypothesis transcripts only.

The local commerce preview includes a responsive sales page, proposed Free/Pro/Early Access/Business pricing, private order-access portal, SQLite ledger, operator-recorded settlement/refund, Ed25519 device-bound offline grant issuance and desktop verification. Existing beta functionality is not gated, no live payment endpoint or production signing key is included, and no external deployment is made. Read [commercial readiness and local instructions](docs/COMMERCIAL-READINESS.md). Tests cover actual local HTTP flow, ledger transactions and isolated Electron fixture activation; they do not establish native Windows or real payment acceptance.

### Dictation workflow improvements
The local voice-snippet editor under General accepts up to 50 user-authored, distinct multiword phrases. Quick finalized-phrase dictation expands an exact phrase using the saved text (no extra AI request), after existing session voice-command checks. Partial matches do not expand; realtime and advanced recording do not use this feature. Clean dictation prompts request paragraph/list formatting and explicit self-correction within a single segment, never rewriting already inserted text. Ask can replay its latest reply using local speech or already returned cloud audio; an explicit retry may invoke the authorized cloud speech provider if the previous request failed. Speech availability still depends on configured voices and consent; actual Windows and cloud audio acceptance remain pending.

## 2.0.0-beta.1
Improved one-click authorized Act capture, bounded multilingual commands and spoken result feedback; shared voice settings, local voice choice/speed, explicit in-conversation cloud voice configuration and replay. Adds on-screen quick Write hold-to-talk, microphone choice, writing styles, bounded voice editing, searchable history, text notes and metadata-only AI connection diagnostics. See [V2 acceptance and limitations](docs/V2-ACCEPTANCE.md). The beta is not a verified native Windows production release; the manual commerce preview remains undeployed.

## 2.1.0-beta.1
Shared conversational Ask/Act composer, text-first requests, explicit session authorization, fixed website launching for ChatGPT, Facebook, YouTube, Gmail, X and WhatsApp, and scoped action results. See [V2.1 acceptance boundaries](docs/V21-ACCEPTANCE.md). Write and the Signature Floating Widget are retained.
