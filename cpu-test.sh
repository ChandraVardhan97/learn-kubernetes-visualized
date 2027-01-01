#!/usr/bin/env bash
source public/labs/m38/_common.sh
echo "RESULT cpu $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2) fam $(grep -m1 'cpu family' /proc/cpuinfo | grep -oE '[0-9]+') model $(grep -m1 -E '^model\s+:' /proc/cpuinfo | grep -oE '[0-9]+')"
echo "RESULT flags $(grep -m1 flags /proc/cpuinfo | grep -oE 'avx2|avx512[a-z_0-9]+|amx[a-z_0-9]+|avx_vnni' | sort -u | tr '\n' ' ')"
grep -m1 'model name' /proc/cpuinfo | grep -qE '6975P|8573C|9V45|9V74|7763' && { echo "RESULT known, skipped"; exit 0; }
try() {
  name=$1; shift
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --shm-size 1g -p 127.0.0.1:8000:8000 -v "$VOLUME:/root/.cache/huggingface" -e VLLM_USE_V2_MODEL_RUNNER=0 \
    $EXTRA "$IMAGE" "$MODEL" --revision "$REVISION" --max-model-len 2048 --max-num-seqs 64 --kv-cache-memory-bytes 512M --enforce-eager "$@" >/dev/null
  for ((i = 0; i < 300; i += 3)); do curl -sf "$URL/health" >/dev/null && break; sleep 3; done
  s=$SECONDS
  if curl -sf --max-time 200 "$URL/v1/chat/completions" -H 'Content-Type: application/json' -d '{"model":"'"$MODEL"'","messages":[{"role":"user","content":"Hello"}],"max_tokens":20}' >/dev/null; then
    echo "RESULT $name ok $((SECONDS - s)) s"
  else
    echo "RESULT $name CRASH"
    sleep 3
    docker logs "$NAME" 2>&1 | grep -v Route | head -120
    sudo dmesg | tail -8
  fi
}
EXTRA=
try f32 --dtype float32
try auto --dtype auto
EXTRA="-e VLLM_CPU_CI_ENV=1"; try f32-eager --dtype float32
EXTRA="-e ONEDNN_MAX_CPU_ISA=AVX2"; try f32-onednn-avx2 --dtype float32
EXTRA="-e ATEN_CPU_CAPABILITY=avx2"; try f32-aten-avx2 --dtype float32
exit 0
