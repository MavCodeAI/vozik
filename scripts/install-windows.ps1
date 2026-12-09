$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 22 or newer from nodejs.org first.' }
if ([int]((node -p "process.versions.node.split('.')[0]")) -lt 22) { throw 'Node.js 22+ required.' }
if (-not (Get-Command corepack.cmd -ErrorAction SilentlyContinue)) { throw 'Node.js 22 with Corepack required.' }
$bin = Join-Path (Get-Location) '.voizy-bin'
New-Item -ItemType Directory -Path $bin -Force | Out-Null
corepack.cmd enable --install-directory $bin pnpm
if ($LASTEXITCODE -ne 0) { throw 'Corepack setup failed.' }
$env:Path = "$bin;$env:Path"
if (Test-Path pnpm-lock.yaml) { pnpm.cmd install --frozen-lockfile } else { pnpm.cmd install --no-frozen-lockfile }
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
pnpm.cmd test
if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
pnpm.cmd start
if ($LASTEXITCODE -ne 0) { throw 'Application failed.' }
