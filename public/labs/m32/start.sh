#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
docker rm -f "$NAME" >/dev/null 2>&1 || true
echo 'Starting the model server. The first time, this downloads about 3 GB.'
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
