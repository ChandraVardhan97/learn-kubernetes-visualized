#!/usr/bin/env bash
echo "RESULT cpu $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2) bf16 $(grep -c avx512_bf16 /proc/cpuinfo) avx512 $(grep -c avx512f /proc/cpuinfo) stepping $(grep -m1 stepping /proc/cpuinfo | grep -oE '[0-9]+') ucode $(grep -m1 microcode /proc/cpuinfo | cut -d: -f2) kernel $(uname -r)"
grep -q avx512_bf16 /proc/cpuinfo && { echo "RESULT has bf16, skipped"; exit 0; }
grep -q 7763 /proc/cpuinfo && { echo 'RESULT known, skipped'; exit 0; }
cd public/labs/m38
one() {
  s=$SECONDS
  if bash start.sh "$2" >/tmp/out 2>&1; then echo "RESULT $1 ok $((SECONDS - s)) s"; else
    echo "RESULT $1 CRASH"
    docker logs kv-model 2>&1 | grep -v Route | grep -v 'core.py:1368\|async_llm.py:843' | head -150
    docker inspect kv-model -f '{{json .State}}'
    sudo dmesg | tail -25; free -m
  fi
}
one "start 1" good; one "start 2" good
URL=http://127.0.0.1:8000
# The same start, with one setting changed each time.
variant() {
  cp -r ../m38 /tmp/v-$1; mkdir -p /tmp/w; rm -rf /tmp/w/m38; mv /tmp/v-$1 /tmp/w/m38; cd /tmp/w/m38
  sed -i "s#-e HF_HUB_OFFLINE#-e HF_HUB_OFFLINE $2#" start.sh
  [ -z "${3:-}" ] || sed -i "s#DTYPE=float32#DTYPE=$3#" _common.sh
  one "$1" good; cd - >/dev/null
}
if ! bash check-none 2>/dev/null && [ "$(curl -s -o /dev/null -w '%{http_code}' $URL/health)" != 200 ]; then
  variant bfloat16 "" auto
  variant eager "-e VLLM_CPU_CI_ENV=1"
  variant onednn-avx2 "-e ONEDNN_MAX_CPU_ISA=AVX2"
  variant aten-default "-e ATEN_CPU_CAPABILITY=default"
  variant v2runner "-e VLLM_USE_V2_MODEL_RUNNER=1"
fi
exit 0
