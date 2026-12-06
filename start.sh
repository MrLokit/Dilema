#!/bin/sh

cd "$(dirname "$0")" || exit 1

if ! node -v >/dev/null 2>&1; then
  echo "Node.js is not installed. Please install it from https://nodejs.org and try again."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  if ! npm install; then
    echo "Error: Failed to install dependencies. Please check your internet connection and try again."
    exit 1
  fi
fi

echo "Starting Ethical Dilemmas..."
sleep 2

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:3000" >/dev/null 2>&1 &
elif command -v sensible-browser >/dev/null 2>&1; then
  sensible-browser "http://localhost:3000" >/dev/null 2>&1 &
else
  echo "Could not find xdg-open or sensible-browser. Open http://localhost:3000 in your browser."
fi

npm start
exit $?
