#!/bin/sh
# Compatibility wrapper for existing POSIX automation.
# The real build is cross-platform: scripts/build-local.mjs (npm run build:local).
set -eu
LOCAL_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
if command -v node >/dev/null 2>&1; then
  NODE=$(command -v node)
elif [ -n "${FIGMA_NODE_BIN:-}" ] && [ -x "$FIGMA_NODE_BIN" ]; then
  NODE="$FIGMA_NODE_BIN"
else
  echo "Node.js >=22.12 is required. Set FIGMA_NODE_BIN or add node to PATH." >&2
  exit 127
fi
exec "$NODE" "$LOCAL_DIR/../scripts/build-local.mjs"
