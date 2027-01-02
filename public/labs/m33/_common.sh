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
# (AVX-512) of a new processor. The builder only looks at the name of the processor, so these programs use the
# hidden circuits, and the server crashes. On such a machine, give vLLM a builder that leaves AVX-512 out.
check_builder() {
  BUILDER=
  docker run --rm --entrypoint python "$IMAGE" -c '
from triton._C.libtriton import llvm
import triton.backends.cpu.compiler as builder
names = "znver4 znver5 znver6 skylake-avx512 cascadelake cooperlake icelake-server sapphirerapids emeraldrapids graniterapids"
if llvm.get_cpu_name() in names.split() and "avx512f" not in llvm.get_cpu_features():
    old = "llvm.translate_to_host_asm(src, options.enable_fp_fusion, options.enable_fast_math)"
    new = "llvm.translate_to_asm(src, llvm.get_cpu_tripple(), \"x86-64-v3\", \"\", [], options.enable_fp_fusion, False)"
    print(open(builder.__file__).read().replace(old, new))
' >.builder.py
  if [ -s .builder.py ]; then
    echo 'This machine hides some circuits of its processor. The server gets a builder that does not use them.'
    BUILDER=$PWD/.builder.py:/opt/venv/lib/python3.12/site-packages/triton/backends/cpu/compiler.py:ro
  else
    rm -f .builder.py
  fi
}
if docker container inspect "$NAME" >/dev/null 2>&1 && [ "$(docker container inspect "$NAME" -f '{{index .Config.Labels "lab"}}')" != m33 ]; then
  echo "Refusing: a container called $NAME exists, and this lab did not create it." >&2
  echo "If it is from another lab of this course, run cleanup.sh in the folder of that lab first." >&2
  exit 2
fi
cd "$(dirname "$0")"
