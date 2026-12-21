@echo off
setlocal
cd /d "%~dp0"
echo GRIDLAB - Chapter 16
echo http://127.0.0.1:4173/#book/16
if not exist "node_modules\.bin\vite.cmd" (
  echo Install the project dependencies first with npm.cmd ci in this folder.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Keep this window open while studying. Press Ctrl+C to stop.
call npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort --open "/#book/16"
if errorlevel 1 (
  echo If GRIDLAB is already running, use the URL shown above.
  pause
)
