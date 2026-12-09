# AppVeyor Windows preview build

This is an alternative to GitHub Actions, not a workaround for GitHub account restrictions. No existing GitHub workflows were removed.

## Enable only on an eligible free plan

1. Confirm your project's licensing and eligibility for AppVeyor's free open-source plan at https://www.appveyor.com/pricing/. Public visibility alone does not grant an open-source license. Do not enable a paid trial or subscription.
2. Sign in at https://ci.appveyor.com/ with GitHub. Grant access to the public MavCodeAI/vozik repository only where supported.
3. Add the existing repository as a project, select the free eligible plan, and use root appveyor.yml. Disable automatic builds/webhooks in project settings if you prefer manual builds.
4. Start a build for main in AppVeyor. Review Console and Artifacts after a successful run.

## Output

- voizy-windows-setup.exe (unsigned NSIS preview)
- voizy-pro-windows-x64.zip (unsigned portable preview)
- SHA256 checksum for each binary
- pnpm-lock.yaml (review and commit before any production release)

The Windows worker installs Node.js 22 and pinned pnpm 10.11.0, checks source syntax, runs unit tests, packages Electron, verifies the ZIP checksum and installation, and launches the installed EXE in smoke-test mode. The setup EXE must exist but NSIS setup execution itself is not tested. No automatic deployment, release publishing, signing, API keys, or paid AI requests. Failed builds do not stage release artifacts.

Users can download the successful build artifacts directly from AppVeyor. No Node.js or pnpm is required on their computers. To publish on GitHub later, review the artifacts and upload them manually to a draft release; do not represent the unsigned preview as a signed release. Real microphone, ASR accuracy, native insertion, dependency security audit, and Windows device acceptance remain required. A smoke test alone does not establish full functionality.

AppVeyor project enrollment, free-plan verification and Windows build execution require authorized account access. This configuration does not itself activate an account or produce a binary.
