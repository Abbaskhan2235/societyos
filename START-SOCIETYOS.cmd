@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not available. Install Node.js 22 or newer, then try again.
  pause
  exit /b 1
)
call npm.cmd run local
if errorlevel 1 (
  echo.
  echo SocietyOS could not start. Read the message above.
  pause
  exit /b 1
)
