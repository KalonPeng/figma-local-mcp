#!/bin/sh
# POSIX launcher shim kept for existing macOS/三谦 bundle configs.
# Prefer "node local/figma-mcp.mjs" (or npm run mcp:local) on new setups.
set -eu
LOCAL_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

if [ -n "${FIGMA_NODE_BIN:-}" ] && [ -x "$FIGMA_NODE_BIN" ]; then
  NODE="$FIGMA_NODE_BIN"
elif command -v node >/dev/null 2>&1; then
  NODE=$(command -v node)
elif [ -x "/opt/homebrew/bin/node" ]; then
  NODE="/opt/homebrew/bin/node"
elif [ -x "/usr/local/bin/node" ]; then
  NODE="/usr/local/bin/node"
elif [ -x "/usr/bin/node" ]; then
  NODE="/usr/bin/node"
else
  echo "[figma-mcp] Node.js >=22.12 is required. Set FIGMA_NODE_BIN or add node to PATH." >&2
  exit 127
fi
exec "$NODE" "$LOCAL_DIR/figma-mcp.mjs"
