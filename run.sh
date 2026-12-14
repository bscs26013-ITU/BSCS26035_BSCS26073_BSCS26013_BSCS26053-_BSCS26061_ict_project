#!/bin/sh
cd "$(dirname "$0")" || exit 1

if [ ! -x .venv/bin/python ]; then
  if command -v python3 >/dev/null 2>&1; then PY=python3; else PY=python; fi
  "$PY" -m venv .venv || exit 1
fi

.venv/bin/python -m pip install -q -r requirements.txt || exit 1

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Open the file .env in this folder and paste your Gemini key after GEMINI_API_KEY="
  echo "Then run this script again."
  exit 0
fi

(
  sleep 3
  if command -v open >/dev/null 2>&1; then
    open http://127.0.0.1:8000
  else
    xdg-open http://127.0.0.1:8000 >/dev/null 2>&1
  fi
) &

exec .venv/bin/python app.py
