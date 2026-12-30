#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
docker rm -f "$NAME" >/dev/null 2>&1 || true
echo 'Starting the model server. The first time, this downloads about 3 GB and can take 5 to 15 minutes.'
# 127.0.0.1 keeps the door closed to the rest of your network.
# The volume keeps the model, so it is downloaded only once.
docker run -d --name "$NAME" --label lab=m32 --shm-size 1g \
  -p 127.0.0.1:8000:8000 \
  -v "$VOLUME:/root/.cache/huggingface" \
  -e VLLM_USE_V2_MODEL_RUNNER=0 \
  "$IMAGE" "$MODEL" --revision "$REVISION" \
  --max-model-len 2048 --kv-cache-memory-bytes 512M --enforce-eager >/dev/null
for ((second = 0; second < 900; second += 3)); do
  if curl -sf "$URL/health" >/dev/null; then
    echo 'The server is up. Sending one short question first, because the first answer is always slow ...'
    if ! curl -sf --max-time 600 "$URL/v1/chat/completions" -H 'Content-Type: application/json' -d '{"model":"'"$MODEL"'","messages":[{"role":"user","content":"Hello"}],"max_tokens":2}' >/dev/null; then
      docker logs --tail 20 "$NAME" >&2
      echo 'The server gave no answer. Stop other containers to free memory, and run this again.' >&2
      exit 1
    fi
    echo "The model server is ready at $URL"
    exit 0
  fi
  if [ "$(docker container inspect "$NAME" -f '{{.State.Running}}')" != true ]; then
    docker logs --tail 20 "$NAME" >&2
    echo 'The server stopped. The lines above say why.' >&2
    exit 1
  fi
  [ $((second % 30)) -ne 27 ] || echo 'Still loading the model ...'
  sleep 3
done
docker logs --tail 20 "$NAME" >&2
echo 'The server did not get ready in 15 minutes. The lines above are its last words.' >&2
exit 1
