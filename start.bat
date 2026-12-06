@echo off

cd /d "%~dp0"

node -v >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed. Please install it from https://nodejs.org and try again.
  powershell.exe -NoProfile -Command "Add-Type -AssemblyName PresentationFramework; [void][System.Windows.MessageBox]::Show('Node.js is not installed. Please install it from https://nodejs.org and try again.', 'Ethical Dilemmas', 'OK', 'Error')"
  exit /b 1
)

if not exist "node_modules\" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo Error: Failed to install dependencies. Please check your internet connection and try again.
    exit /b 1
  )
)

echo Starting Ethical Dilemmas...
timeout /t 2 /nobreak >nul
start "" "http://localhost:3000"

call npm start
set "SERVER_EXIT=%ERRORLEVEL%"

if not "%SERVER_EXIT%"=="0" (
  echo.
  echo The server stopped with an error. Review the messages above.
  pause
)

exit /b %SERVER_EXIT%
