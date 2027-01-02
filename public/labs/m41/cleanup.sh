#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
docker rm -f "$NAME" >/dev/null 2>&1 || true
rm -f .builder.py
if [ "${1:-}" = --all ]; then
  docker volume rm -f "$VOLUME" >/dev/null
  for image in "$IMAGE" "$LLAMA_IMAGE"; do
    ! docker image inspect "$image" >/dev/null 2>&1 || docker image rm "$image" >/dev/null
  done
  echo 'The server, the models and the images are gone.'
else
  echo 'The server is gone. The model stays on your disk for the next lab.'
  echo 'To delete the downloads too, run: bash cleanup.sh --all'
fi
