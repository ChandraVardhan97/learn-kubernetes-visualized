#!/usr/bin/env bash
# Removes the servers, the picker, the gateway and their network. The images stay, unless you add --all.
source "$(dirname "$0")/_common.sh"
found=$(docker ps -aq --filter label=lab=m46)
[ -z "$found" ] || docker rm -f $found >/dev/null
docker network rm "$NETWORK" >/dev/null 2>&1 || true
if [ "${1:-}" = --all ]; then
  for image in "$SIMULATOR" "$PICKER" "$GATEWAY"; do docker image rm "$image" >/dev/null 2>&1 || true; done
  echo 'The containers, their network and the images are gone.'
else
  echo 'The containers and their network are gone. The images (450 MB) stay for the next labs.'
  echo 'To delete them too, run: bash cleanup.sh --all'
fi
