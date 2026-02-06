#!/usr/bin/env bash
#
# Build script for Interactive Mechanism Labs.
#
# Produces self-contained HTML files in dist/ that work:
# - From file:// protocol (double-click to open, no server)
# - On GitHub Pages or any static host
# - With all JS and CSS inlined (zero external dependencies)
#
# Source files in shared/ remain modular and canonical.
# This script inlines them at build time.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
DIST="$PROJECT_ROOT/dist"

echo "Building Interactive Mechanism Labs..."
echo "Source: $PROJECT_ROOT"
echo "Output: $DIST"
echo ""

# Clean
rm -rf "$DIST"
mkdir -p "$DIST"

# Run the bundler
python3 "$SCRIPT_DIR/bundle.py"

echo ""
echo "Build complete."
echo ""
echo "Open directly (no server needed):"
echo "  open $DIST/site/index.html"
echo ""
echo "Or serve:"
echo "  cd $DIST && python3 -m http.server 8080"
