#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# How much memory the server may use for notes. The first word after the command changes it.
CACHE=${1:-64M}
docker rm -f "$NAME" >/dev/null 2>&1 || true
if docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo 'Starting the model server. This takes one to three minutes.'
else
  echo 'Starting the model server. The first time, this downloads about 3 GB and can take 5 to 15 minutes.'
fi
# The model file uses the number format bfloat16. Many ARM chips, such as the Apple M1,
# cannot calculate with it, and the server would crash. float16 works on them.
DTYPE=auto
case "$(docker version -f '{{.Server.Arch}}')" in arm64|aarch64) DTYPE=float16 ;; esac
# 127.0.0.1 keeps the door closed to the rest of your network.
# The volume keeps the model, so it is downloaded only once.
docker run -d --name "$NAME" --label lab=m37 --shm-size 1g \
  -p 127.0.0.1:8000:8000 \
  -v "$VOLUME:/root/.cache/huggingface" \
  -e VLLM_USE_V2_MODEL_RUNNER=0 -e HF_HUB_OFFLINE \
  "$IMAGE" "$MODEL" --revision "$REVISION" \
  --dtype "$DTYPE" --max-model-len 512 --kv-cache-memory-bytes "$CACHE" --enforce-eager >/dev/null
for ((second = 0; second < 900; second += 3)); do
  if curl -sf "$URL/health" >/dev/null; then
    echo 'The server is up. Sending one short question first, because the first answer is always slow ...'
    if ! curl -sf --max-time 600 "$URL/v1/chat/completions" -H 'Content-Type: application/json' -d '{"model":"'"$MODEL"'","messages":[{"role":"user","content":"Hello"}],"max_tokens":2}' >/dev/null; then
      docker logs --tail 40 "$NAME" >&2
      sleep 2
      if [ "$(docker container inspect "$NAME" -f '{{.State.Running}}')" = true ]; then
        echo 'The server gave no answer in 10 minutes. Stop other containers and run this again.' >&2
      else
        echo 'The server crashed on its first question. Look for the first ERROR line above.' >&2
      fi
      exit 1
    fi
    echo "The model server is ready at $URL"
    docker logs "$NAME" 2>&1 | grep -o 'KV cache size: .*' | head -1
    exit 0
  fi
  if [ "$(docker container inspect "$NAME" -f '{{.State.Running}}')" != true ]; then
    # The log is long. The line with ValueError usually names the reason.
    reason=$(docker logs "$NAME" 2>&1 | grep -o 'ValueError: .*' | head -1 || true)
    if [ -n "$reason" ]; then echo "$reason" >&2; else docker logs --tail 20 "$NAME" >&2; fi
    echo 'The server stopped. The lines above say why.' >&2
    exit 1
  fi
  [ $((second % 30)) -ne 27 ] || echo 'Still loading the model ...'
  sleep 3
done
docker logs --tail 20 "$NAME" >&2
echo 'The server did not get ready in 15 minutes. The lines above are its last words.' >&2
exit 1
