#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# Three servers have something wrong with them. Do not look at the next lines before you have found out what.
case "${1:-good}" in
  good) SETTINGS=(--max-num-seqs 64 --kv-cache-memory-bytes 512M) ;;
  a) SETTINGS=(--max-num-seqs 2 --kv-cache-memory-bytes 512M) ;;
  b) SETTINGS=(--max-num-seqs 64 --kv-cache-memory-bytes 96M) ;;
  c) SETTINGS=(--max-num-seqs 16 --max-num-batched-tokens 32 --kv-cache-memory-bytes 512M) ;;
  *) echo 'Choose one of: good, a, b, c' >&2; exit 2 ;;
esac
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
began=$SECONDS
docker run -d --name "$NAME" --label lab=m38 --shm-size 1g \
  -p 127.0.0.1:8000:8000 \
  -v "$VOLUME:/root/.cache/huggingface" \
  -e VLLM_USE_V2_MODEL_RUNNER=0 -e HF_HUB_OFFLINE \
  "$IMAGE" "$MODEL" --revision "$REVISION" \
  --dtype "$DTYPE" --max-model-len 2048 "${SETTINGS[@]}" --enforce-eager --enable-prompt-tokens-details >/dev/null
for ((second = 0; second < 900; second += 3)); do
  if curl -sf "$URL/health" >/dev/null; then
    ready=$((SECONDS - began))
    asked=$SECONDS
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
    echo "Cold start: $ready s until the server was up, then $((SECONDS - asked)) s for the first question."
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
