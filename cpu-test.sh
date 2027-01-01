#!/usr/bin/env bash
source public/labs/m38/_common.sh
echo "RESULT cpu $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2) fam $(grep -m1 'cpu family' /proc/cpuinfo | grep -oE '[0-9]+') model $(grep -m1 -E '^model\s+:' /proc/cpuinfo | grep -oE '[0-9]+')"
echo "RESULT flags $(grep -m1 flags /proc/cpuinfo | grep -oE 'avx2|avx512[a-z_0-9]+|amx[a-z_0-9]+|avx_vnni' | sort -u | tr '\n' ' ')"
try() {
  name=$1; shift
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --shm-size 1g -p 127.0.0.1:8000:8000 -v "$VOLUME:/root/.cache/huggingface" -e VLLM_USE_V2_MODEL_RUNNER=0 \
    "$IMAGE" "$MODEL" --revision "$REVISION" --max-model-len 2048 --max-num-seqs 64 --kv-cache-memory-bytes 512M --enforce-eager "$@" >/dev/null
  for ((i = 0; i < 300; i += 3)); do curl -sf "$URL/health" >/dev/null && break; sleep 3; done
  s=$SECONDS
  if curl -sf --max-time 200 "$URL/v1/chat/completions" -H 'Content-Type: application/json' -d '{"model":"'"$MODEL"'","messages":[{"role":"user","content":"Hello"}],"max_tokens":20}' >/dev/null; then
    echo "RESULT $name ok $((SECONDS - s)) s"
  else
    echo "RESULT $name CRASH"
    sleep 3
    docker logs "$NAME" 2>&1 | grep -vE 'Loading|INFO.*(Route|route)' | grep -iE 'worker|signal|died|illegal|fault|exit|core.py:[0-9]+\] (File|Runtime)|ERROR' | head -40
    sudo dmesg | tail -5
  fi
}
try f32 --dtype float32
try auto --dtype auto
