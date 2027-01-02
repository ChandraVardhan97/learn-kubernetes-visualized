#!/usr/bin/env bash
# Removes the two servers and the notes. The model and the image stay, unless you add --all.
source "$(dirname "$0")/_common.sh"
found=$(docker ps -aq --filter label=lab=m47)
[ -z "$found" ] || docker rm -f $found >/dev/null
docker volume rm "$NOTES" >/dev/null 2>&1 || true
rm -rf results
if [ "${1:-}" = --all ]; then
  docker volume rm "$VOLUME" >/dev/null 2>&1 || true
  docker image rm "$IMAGE" >/dev/null 2>&1 || true
  echo 'The servers, the notes, the model and the image are gone.'
else
  echo 'The servers and the notes are gone. The model and the image stay for other labs.'
  echo 'To delete them too, run: bash cleanup.sh --all'
fi
