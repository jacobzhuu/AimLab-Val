@echo off
setlocal DisableDelayedExpansion
set "page=%~dp0IndoorRange.html"
if not exist "%page%" (
  echo Open Play-Windows.cmd in the dist folder after running npm run build.
  pause
  exit /b 1
)

rem Keep the GPU selection local to the range, even if Chrome is already open.
set "browser=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" (
  echo Google Chrome was not found. Open IndoorRange.html in your browser.
  pause
  exit /b 1
)
start "" "%browser%" --user-data-dir="%LOCALAPPDATA%\AimLab-Val\Chrome" --no-first-run --no-default-browser-check --force_high_performance_gpu --start-maximized --new-window "file:///%page:\=/%#raw"
