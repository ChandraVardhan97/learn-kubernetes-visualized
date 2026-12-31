#!/usr/bin/env bash
# This lab needs Docker only. It does not use the practice cluster.
set -euo pipefail
for tool in docker curl python3; do command -v "$tool" >/dev/null || { echo "Missing dependency: $tool" >&2; exit 2; }; done
docker info >/dev/null 2>&1 || { echo 'Docker is not running. Start Docker and try again.' >&2; exit 2; }
NAME=kv-model
VOLUME=kv-models
# llama.cpp, build 13810. The digest is pinned, so everyone runs exactly the same tools.
IMAGE=ghcr.io/ggml-org/llama.cpp:full@sha256:ba48ffe5fc87f1d6810a4c918f07211c945b18c1bbb1dafd69428349a3feca80
if docker container inspect "$NAME" >/dev/null 2>&1 && [ "$(docker container inspect "$NAME" -f '{{index .Config.Labels "lab"}}')" != m35 ]; then
  echo "Refusing: a container called $NAME exists, and this lab did not create it." >&2
  echo "If it is from another lab of this course, run cleanup.sh in the folder of that lab first." >&2
  exit 2
fi
cd "$(dirname "$0")"
