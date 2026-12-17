#!/bin/bash
# Double-click to play. Close this window to stop.
# Plays a finished copy, so edits made meanwhile don't interrupt the game.
cd "$(dirname "$0")" || exit 1
stop() { echo "$1"; read -r -p "Press Return to close."; exit 1; }
command -v npm >/dev/null || stop "Node.js is needed first: https://nodejs.org"
[ -d node_modules ] || npm install || stop "Install failed."
if npx vite build --outDir play.new --emptyOutDir --logLevel error; then rm -rf play && mv play.new play
elif [ -d play ]; then echo "The newest edits are not finished, so this is the last working copy."
else stop "The game could not be built."; fi
npx vite preview --outDir play --port 4173 --open
