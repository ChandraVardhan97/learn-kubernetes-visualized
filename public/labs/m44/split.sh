#!/usr/bin/env bash
# Runs split.py inside the container. Try: bash split.sh --help
source "$(dirname "$0")/_common.sh"
if [ "$(docker container inspect "$NAME" -f '{{.State.Running}}' 2>/dev/null)" != true ]; then
  echo 'The workshop is not running. Start it with: bash start.sh' >&2
  exit 1
fi
docker exec "$NAME" python3 lab/split.py "$@"
