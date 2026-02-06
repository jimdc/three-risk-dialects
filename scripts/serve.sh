#!/usr/bin/env bash
#
# Serve the project locally for development.
# Serves from the project root so relative paths work.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
PORT="${1:-8080}"

# Kill any existing process on the target port
if lsof -ti :"$PORT" > /dev/null 2>&1; then
  echo "Port $PORT in use. Killing existing process..."
  lsof -ti :"$PORT" | xargs kill -9 2>/dev/null || true
  sleep 0.5
fi

echo "Serving Interactive Mechanism Labs on http://localhost:$PORT"
echo "Open: http://localhost:$PORT/site/index.html"
echo ""

cd "$PROJECT_ROOT"
python3 -m http.server "$PORT"
