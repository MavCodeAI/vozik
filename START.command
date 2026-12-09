#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null || { echo 'Install Node.js 22+ from nodejs.org'; exit 1; }
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || { echo 'Node.js 22+ required'; exit 1; }
command -v corepack >/dev/null || { echo "Corepack required"; exit 1; }
mkdir -p .voizy-bin
corepack enable --install-directory "$PWD/.voizy-bin" pnpm
export PATH="$PWD/.voizy-bin:$PATH"
if [ -f pnpm-lock.yaml ]; then pnpm install --frozen-lockfile; else pnpm install --no-frozen-lockfile; fi
pnpm test
exec pnpm start
