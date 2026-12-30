#!/bin/sh
# Stop only the local Figma relay listener on port 3055.
PATH="/usr/sbin:/sbin:/usr/bin:/bin:${PATH:-}"; export PATH
PIDS="$(lsof -nP -tiTCP:3055 -sTCP:LISTEN 2>/dev/null || true)"
[ -z "$PIDS" ] && { echo "Figma local relay is not running."; exit 0; }
for pid in $PIDS; do
  cmd="$(ps -p "$pid" -o command= 2>/dev/null || true)"
  case "$cmd" in
    *"figma-talk/local/relay.mjs"*) kill "$pid" && echo "Stopped local relay pid $pid" ;;
    *) echo "Port 3055 is held by another process: $cmd"; exit 1 ;;
  esac
done
