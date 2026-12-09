# Installs a prebuilt release; no Node.js, pnpm or build tools required.
[CmdletBinding()]
param(
  [string]$Archive,
  [string]$ChecksumFile,
  [ValidatePattern('^v[0-9]+\.[0-9]+\.[0-9]+(?:[-.][A-Za-z0-9.-]+)?$')][string]$Version,
  [string]$Destination = (Join-Path $env:LOCALAPPDATA 'Programs\Voizy Pro'),
  [switch]$NoShortcut,
  [switch]$NoLaunch
)
$ErrorActionPreference = 'Stop'
if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -and $env:PROCESSOR_ARCHITEW6432 -ne 'AMD64') { throw 'Windows x64 required.' }
$Destination = [IO.Path]::GetFullPath($Destination)
$defaultDest = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'Programs\Voizy Pro'))
if ($Destination -ne $defaultDest -and !($NoShortcut -and $NoLaunch)) { throw 'Custom destination is only supported for unattended smoke tests.' }
$parent = Split-Path -Parent $Destination
New-Item -ItemType Directory -Force -Path $parent | Out-Null
$id = [guid]::NewGuid().ToString('N')
$stage = Join-Path $parent ".voizy-stage-$id"
$backup = Join-Path $parent ".voizy-backup-$id"
New-Item -ItemType Directory -Path $stage | Out-Null
try {
  if (!$Archive) {
    if (!$Version) { throw 'Specify a published version or local ZIP and SHA256 file.' }
    $base = "https://github.com/MavCodeAI/vozik/releases/download/$Version"
    $Archive = Join-Path $stage 'release.zip'
    $ChecksumFile = Join-Path $stage 'release.sha256'
    Invoke-WebRequest -UseBasicParsing -Uri "$base/voizy-pro-windows-x64.zip" -OutFile $Archive
    Invoke-WebRequest -UseBasicParsing -Uri "$base/voizy-pro-windows-x64.zip.sha256" -OutFile $ChecksumFile
  }
  if (!$ChecksumFile) { throw 'Checksum file required.' }
  $expected = (Get-Content -Raw -LiteralPath $ChecksumFile).Trim()
  if ($expected -notmatch '^[A-Fa-f0-9]{64}$') { throw 'Invalid SHA256 checksum.' }
  if ((Get-FileHash -Algorithm SHA256 -LiteralPath $Archive).Hash -ne $expected) { throw 'Release checksum mismatch.' }
  $expanded = Join-Path $stage 'app'
  Expand-Archive -LiteralPath $Archive -DestinationPath $expanded
  $exeName = 'Voizy Pro.exe'
  if (!(Test-Path -LiteralPath (Join-Path $expanded $exeName) -PathType Leaf) -or !(Test-Path -LiteralPath (Join-Path $expanded 'resources/app.asar') -PathType Leaf)) { throw 'Invalid app package.' }
  $destExe = Join-Path $Destination $exeName
  $running = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $destExe }
  if ($running) { throw 'Close Voizy Pro from the tray before installing an update.' }
  $hadOld = Test-Path -LiteralPath $Destination
  if ($hadOld) { Move-Item -LiteralPath $Destination -Destination $backup }
  try { Move-Item -LiteralPath $expanded -Destination $Destination }
  catch { if ($hadOld) { Move-Item -LiteralPath $backup -Destination $Destination }; throw }
  if ($hadOld) { Remove-Item -LiteralPath $backup -Recurse -Force }
  if (!$NoShortcut) {
    $menu = [Environment]::GetFolderPath('Programs')
    $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $menu 'Voizy Pro.lnk'))
    $shortcut.TargetPath = $destExe
    $shortcut.WorkingDirectory = $Destination
    $shortcut.Save()
  }
  if (!$NoLaunch) { Start-Process -FilePath $destExe }
  Write-Host "Installed prebuilt Voizy Pro at $Destination"
} finally { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
