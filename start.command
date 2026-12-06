#!/bin/bash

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
open "http://localhost:3000"

npm start
exit $?
