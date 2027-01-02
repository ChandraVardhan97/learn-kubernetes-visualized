#!/usr/bin/env bash
# This lab needs Docker only. It does not use the practice cluster.
set -euo pipefail
for tool in docker curl python3; do command -v "$tool" >/dev/null || { echo "Missing dependency: $tool" >&2; exit 2; }; done
docker info >/dev/null 2>&1 || { echo 'Docker is not running. Start Docker and try again.' >&2; exit 2; }
CONTAINERS='kv-first kv-second'
VOLUME=kv-models
NOTES=kv-notes
# The version and its digest are pinned, so everyone runs exactly the same server.
IMAGE=ghcr.io/ggml-org/llama.cpp:full@sha256:ba48ffe5fc87f1d6810a4c918f07211c945b18c1bbb1dafd69428349a3feca80
MODEL=HuggingFaceTB/SmolLM2-360M-Instruct
REVISION=a10cc1512eabd3dde888204e902eca88bddb4951
for container in $CONTAINERS; do
  if docker container inspect "$container" >/dev/null 2>&1 && [ "$(docker container inspect "$container" -f '{{index .Config.Labels "lab"}}')" != m47 ]; then
    echo "Refusing: a container called $container exists, and this lab did not create it." >&2
    exit 2
  fi
done
cd "$(dirname "$0")"
