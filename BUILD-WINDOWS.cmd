@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
echo Voizy Pro - Windows x64 build launcher
echo Builds an unsigned Windows installer locally. Internet is required.
if not "%PROCESSOR_ARCHITECTURE%"=="AMD64" if not "%PROCESSOR_ARCHITEW6432%"=="AMD64" goto unsupported
call :findnode
if not errorlevel 1 goto ready
where winget.exe >nul 2>nul
if errorlevel 1 goto nonode
echo Node.js 22 or newer is needed.
echo Windows Package Manager will offer to install Node.js LTS.
winget.exe install --id OpenJS.NodeJS.LTS --exact --source winget
if errorlevel 1 goto nonode
call :findnode
if errorlevel 1 goto nonode
:ready
where corepack.cmd >nul 2>nul
if errorlevel 1 goto nopnpm
if not exist .voizy-bin mkdir .voizy-bin
call corepack.cmd enable --install-directory "%CD%\.voizy-bin" pnpm
if errorlevel 1 goto nopnpm
set "PATH=%CD%\.voizy-bin;%PATH%"
call pnpm.cmd --version
if errorlevel 1 goto nopnpm
set "VOIZY_SIGNED_RELEASE=false"
set "CSC_IDENTITY_AUTO_DISCOVERY=false"
set "CSC_LINK="
set "CSC_KEY_PASSWORD="
echo [1/4] Installing dependencies...
if exist pnpm-lock.yaml (
  call pnpm.cmd install --frozen-lockfile
) else (
  call pnpm.cmd install --no-frozen-lockfile
)
if errorlevel 1 goto failed
echo [2/4] Checking source...
call pnpm.cmd run check
if errorlevel 1 goto failed
echo [3/4] Running tests...
call pnpm.cmd test
if errorlevel 1 goto failed
echo [4/4] Building Windows installer...
if not exist dist mkdir dist
if exist dist\voizy-windows-setup.exe del /q dist\voizy-windows-setup.exe
call pnpm.cmd run package:desktop --win nsis --x64
if errorlevel 1 goto failed
if not exist dist\voizy-windows-setup.exe goto failed
echo.
echo Build succeeded. Installer: "%CD%\dist\voizy-windows-setup.exe"
echo This installer is unsigned. Native microphone and AI tests are still required.
choice /C YN /M "Launch the installer now"
if errorlevel 2 goto success
start "" "%CD%\dist\voizy-windows-setup.exe"
:success
pause
exit /b 0
:findnode
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul
if not errorlevel 1 exit /b 0
set "PATH=%ProgramFiles%\nodejs;%LocalAppData%\Programs\nodejs;%PATH%"
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>nul
exit /b %ERRORLEVEL%
:unsupported
echo This launcher targets Windows x64. Other architectures are not verified.
goto failed
:nopnpm
echo Corepack or pnpm bootstrap failed. Check registry access and use Node.js 22 with Corepack.
goto failed
:nonode
echo Install Node.js 22 or newer from https://nodejs.org/ and run this launcher again.
:failed
echo Build did not complete. Read the error above; no successful installer is claimed.
pause
exit /b 1
