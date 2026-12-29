#!/usr/bin/env bash
# Pulls the handle of the side door on every node, without a badge. 401 is good, 200 is bad.
source "$(dirname "$0")/_common.sh"
for node in $(kind get nodes --name kv-lab | sort); do
  printf '%-22s %s\n' "$node" "$(docker exec "$node" curl -sk -o /dev/null -w '%{http_code}' https://localhost:10250/pods || true)"
done
