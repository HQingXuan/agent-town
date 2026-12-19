#!/bin/bash
# Double-click on a Mac to play Car Town: serves this folder and opens the game.
# (Browsers block ES modules on file://, so the page needs a local server.)
cd "$(dirname "$0")"
PORT=8000
while lsof -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; do PORT=$((PORT+1)); done
URL="http://localhost:$PORT/demo/car-town.html"
echo "Car Town is running at $URL"
echo "Close this window (or press Ctrl+C) to stop."
(sleep 1; open "$URL") &
exec python3 -m http.server $PORT --bind 127.0.0.1
