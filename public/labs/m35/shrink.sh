#!/usr/bin/env bash
# Runs the tools inside the container. Try: bash shrink.sh --help
source "$(dirname "$0")/_common.sh"
if [ "$(docker container inspect "$NAME" -f '{{.State.Running}}' 2>/dev/null)" != true ]; then
  echo 'The workshop is not running. Start it with: bash start.sh' >&2
  exit 1
fi
if [ "${1:-}" = tiny ]; then docker exec "$NAME" python3 lab/tiny.py; else docker exec -e HF_HUB_DISABLE_PROGRESS_BARS=1 "$NAME" python3 lab/shrink.py "$@"; fi
