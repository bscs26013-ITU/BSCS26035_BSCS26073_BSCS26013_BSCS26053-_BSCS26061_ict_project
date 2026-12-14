@echo off
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv || goto :fail
)

".venv\Scripts\python.exe" -m pip install -q -r requirements.txt || goto :fail

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo Open the file .env in this folder and paste your Gemini key after GEMINI_API_KEY=
  echo Then double-click run.bat again.
  pause
  exit /b 0
)

start "" cmd /c "ping -n 4 127.0.0.1 >nul & start http://127.0.0.1:8000"

".venv\Scripts\python.exe" app.py || goto :fail

pause
exit /b 0

:fail
echo.
echo Something went wrong. Read the message above, then close this window.
pause
exit /b 1
