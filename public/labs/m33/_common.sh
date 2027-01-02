#!/usr/bin/env bash
# This lab needs Docker only. It does not use the practice cluster.
set -euo pipefail
for tool in docker curl python3; do command -v "$tool" >/dev/null || { echo "Missing dependency: $tool" >&2; exit 2; }; done
docker info >/dev/null 2>&1 || { echo 'Docker is not running. Start Docker and try again.' >&2; exit 2; }
NAME=kv-model
VOLUME=kv-models
# The version and its digest are pinned, so everyone runs exactly the same server.
IMAGE=vllm/vllm-openai-cpu:v0.30.0@sha256:85d126740e78e9b7270b6cfc01159776d066c445609b7167faf32efc4a86f19d
MODEL=HuggingFaceTB/SmolLM2-360M-Instruct
REVISION=a10cc1512eabd3dde888204e902eca88bddb4951
URL=http://127.0.0.1:8000
# vLLM builds small programs for your processor when it starts. Some virtual machines hide a part of the circuits
# (AVX-512) of a new AMD processor. Then these programs use circuits that the machine refuses, and the server crashes.
# An empty folder in place of the builder makes vLLM use its own ready-made versions.
skip_builder() {
  BUILDER=
  if docker run --rm --entrypoint sh "$IMAGE" -c 'grep -q AuthenticAMD /proc/cpuinfo && ! grep -q avx512f /proc/cpuinfo'; then
    BUILDER=/opt/venv/lib/python3.12/site-packages/triton/backends/cpu
  fi
}
if docker container inspect "$NAME" >/dev/null 2>&1 && [ "$(docker container inspect "$NAME" -f '{{index .Config.Labels "lab"}}')" != m33 ]; then
  echo "Refusing: a container called $NAME exists, and this lab did not create it." >&2
  echo "If it is from another lab of this course, run cleanup.sh in the folder of that lab first." >&2
  exit 2
fi
cd "$(dirname "$0")"
