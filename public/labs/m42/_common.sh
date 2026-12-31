#!/usr/bin/env bash
# This lab needs Docker only. It does not use the practice cluster.
set -euo pipefail
for tool in docker curl python3; do command -v "$tool" >/dev/null || { echo "Missing dependency: $tool" >&2; exit 2; }; done
docker info >/dev/null 2>&1 || { echo 'Docker is not running. Start Docker and try again.' >&2; exit 2; }
NAME=kv-model
VOLUME=kv-models
# The version and its digest are pinned, so everyone runs exactly the same server.
IMAGE=vllm/vllm-openai-cpu:v0.30.0@sha256:85d126740e78e9b7270b6cfc01159776d066c445609b7167faf32efc4a86f19d
LLAMA_IMAGE=ghcr.io/ggml-org/llama.cpp:full@sha256:ba48ffe5fc87f1d6810a4c918f07211c945b18c1bbb1dafd69428349a3feca80
MODEL=HuggingFaceTB/SmolLM2-360M-Instruct
REVISION=a10cc1512eabd3dde888204e902eca88bddb4951
URL=http://127.0.0.1:8000
if docker container inspect "$NAME" >/dev/null 2>&1 && [ "$(docker container inspect "$NAME" -f '{{index .Config.Labels "lab"}}')" != m42 ]; then
  echo "Refusing: a container called $NAME exists, and this lab did not create it." >&2
  echo "If it is from another lab of this course, run cleanup.sh in the folder of that lab first." >&2
  exit 2
fi
cd "$(dirname "$0")"
