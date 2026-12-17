#!/bin/bash
# Double-click to play. Close this window to stop.
cd "$(dirname "$0")" || exit 1
if ! command -v npm >/dev/null; then echo "Node.js is needed first: https://nodejs.org"; read -r -p "Press Return to close."; exit 1; fi
[ -d node_modules ] || npm install || { read -r -p "Install failed. Press Return to close."; exit 1; }
npm run dev
