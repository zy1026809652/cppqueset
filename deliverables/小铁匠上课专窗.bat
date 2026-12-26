@echo off
chcp 65001 >nul
title 小铁匠少儿编程 · 专注上课专窗
set "TARGET=http://129.204.5.3/?kiosk=1"
set "PROFILE=%LOCALAPPDATA%\SmallBlacksmithKiosk"

set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"

if exist "%EDGE%" (
  start "" "%EDGE%" --kiosk "%TARGET%" --edge-kiosk-type=fullscreen --no-first-run --disable-session-crashed-bubble --user-data-dir="%PROFILE%"
  exit /b 0
)
if exist "%CHROME%" (
  start "" "%CHROME%" --kiosk "%TARGET%" --no-first-run --disable-session-crashed-bubble --user-data-dir="%PROFILE%"
  exit /b 0
)

echo 未找到 Microsoft Edge 或 Google Chrome，请先安装其中任意一个浏览器。
pause
