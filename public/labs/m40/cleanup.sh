#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
docker rm -f "$NAME" >/dev/null 2>&1 || true
if [ "${1:-}" = --all ]; then
  docker volume rm -f "$VOLUME" >/dev/null
  ! docker image inspect "$IMAGE" >/dev/null 2>&1 || docker image rm "$IMAGE" >/dev/null
  echo 'The container, the downloaded model and the image are gone. Your files in this folder stay.'
else
  echo 'The container is gone. Your files in this folder and the downloads stay on your disk.'
  echo 'To delete the downloads too, run: bash cleanup.sh --all'
fi
