#!/usr/bin/env bash
# This lab needs Docker only. It does not use the practice cluster, and no model runs.
set -euo pipefail
for tool in docker python3; do command -v "$tool" >/dev/null || { echo "Missing dependency: $tool" >&2; exit 2; }; done
docker info >/dev/null 2>&1 || { echo 'Docker is not running. Start Docker and try again.' >&2; exit 2; }
NETWORK=kv-routing
SERVERS='kv-server-1 kv-server-2 kv-server-3 kv-server-4'
# The versions and their digests are pinned. These three were tested together.
SIMULATOR=ghcr.io/llm-d/llm-d-inference-sim:v1.1.0@sha256:d7d53cae99338eee030d79dd511ad1874916e0700d14b9860c39c7dfe7c7f617
PICKER=ghcr.io/llm-d/llm-d-router-endpoint-picker:v1.1.0@sha256:66cac0fba6de24a582e3cc8b1bd5d4b803da8dbfcb78aec08fb1192faff60940
GATEWAY=envoyproxy/envoy:distroless-v1.40.2@sha256:09ca6f2140a61ad8df11779a4a30d52b48433d444466328494f9188c9c35eded
CONTAINERS="$SERVERS kv-picker kv-gateway"
for container in $CONTAINERS; do
  if docker container inspect "$container" >/dev/null 2>&1 && [ "$(docker container inspect "$container" -f '{{index .Config.Labels "lab"}}')" != m46 ]; then
    echo "Refusing: a container called $container exists, and this lab did not create it." >&2
    echo "If it is from another lab of this course, run cleanup.sh in the folder of that lab first." >&2
    exit 2
  fi
done
cd "$(dirname "$0")"
