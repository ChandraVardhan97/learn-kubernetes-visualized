#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# plain    vLLM as you know it
# guess    vLLM, and it guesses words that it has seen before
# 16bit    llama.cpp with the original weights
# 8bit     llama.cpp with weights of 8 bits
# 4bit     llama.cpp with weights of 4 bits
KIND=${1:-plain}
SETTINGS=()
case "$KIND" in
  plain) ;;
  guess) SETTINGS=(--speculative-config '{"method": "ngram", "num_speculative_tokens": 8, "prompt_lookup_min": 2, "prompt_lookup_max": 4}') ;;
  16bit | 8bit | 4bit) IMAGE=$LLAMA_IMAGE ;;
  *) echo 'Choose one of: plain, guess, 16bit, 8bit, 4bit' >&2; exit 2 ;;
esac
docker rm -f "$NAME" >/dev/null 2>&1 || true
if docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo "Starting the server ($KIND). This takes up to three minutes."
else
  echo "Starting the server ($KIND). The first time, this downloads up to 3 GB and can take 5 to 15 minutes."
fi
# 127.0.0.1 keeps the door closed to the rest of your network. The volume keeps the model.
COMMON=(-d --name "$NAME" --label lab=m41 -p 127.0.0.1:8000:8000 -v "$VOLUME:/root/.cache/huggingface" -e HF_HUB_OFFLINE)
if [ "$IMAGE" = "$LLAMA_IMAGE" ]; then
  # llama.cpp has its own file format. The first start makes the files, and the volume keeps them.
  docker run "${COMMON[@]}" -e HF_HUB_DISABLE_PROGRESS_BARS=1 -e "MODEL=$MODEL" -e "REVISION=$REVISION" -e "KIND=$KIND" --entrypoint bash "$IMAGE" -c '
    set -e
    cd /app
    files=/root/.cache/huggingface/kv-gguf
    mkdir -p "$files"
    if [ ! -f "$files/16bit.gguf" ]; then
      folder=$(python3 -c "import os; from huggingface_hub import snapshot_download; print(snapshot_download(os.environ[\"MODEL\"], revision=os.environ[\"REVISION\"], allow_patterns=[\"config.json\", \"generation_config.json\", \"merges.txt\", \"model.safetensors\", \"special_tokens_map.json\", \"tokenizer.json\", \"tokenizer_config.json\", \"vocab.json\"]))")
      python3 convert_hf_to_gguf.py "$folder" --outtype f16 --outfile "$files/new.gguf"
      mv "$files/new.gguf" "$files/16bit.gguf"
    fi
    if [ ! -f "$files/$KIND.gguf" ]; then
      ./llama-quantize "$files/16bit.gguf" "$files/new.gguf" "Q${KIND%bit}_0"
      mv "$files/new.gguf" "$files/$KIND.gguf"
    fi
    exec ./llama-server -m "$files/$KIND.gguf" --host 0.0.0.0 --port 8000 --parallel 8 --ctx-size 16384 --no-webui' >/dev/null
else
  # The model file uses the number format bfloat16. Many ARM chips, such as the Apple M1,
  # cannot calculate with it, and the server would crash. float16 works on them.
  DTYPE=auto
  case "$(docker version -f '{{.Server.Arch}}')" in arm64|aarch64) DTYPE=float16 ;; esac
  docker run "${COMMON[@]}" --shm-size 1g -e VLLM_USE_V2_MODEL_RUNNER=0 "$IMAGE" "$MODEL" --revision "$REVISION" \
    --dtype "$DTYPE" --max-model-len 2048 --kv-cache-memory-bytes 512M --enforce-eager --enable-prompt-tokens-details \
    ${SETTINGS[@]+"${SETTINGS[@]}"} >/dev/null
fi
for ((second = 0; second < 900; second += 3)); do
  if curl -sf "$URL/health" >/dev/null; then
    echo 'The server is up. Sending one short question first, because the first answer is always slow ...'
    if ! curl -sf --max-time 600 "$URL/v1/chat/completions" -H 'Content-Type: application/json' -d '{"model":"'"$MODEL"'","messages":[{"role":"user","content":"Hello"}],"max_tokens":2}' >/dev/null; then
      docker logs --tail 40 "$NAME" >&2
      echo 'The server gave no answer to its first question. The lines above may say why.' >&2
      exit 1
    fi
    echo "The server is ready at $URL"
    exit 0
  fi
  if [ "$(docker container inspect "$NAME" -f '{{.State.Running}}')" != true ]; then
    docker logs --tail 20 "$NAME" >&2
    echo 'The server stopped. The lines above say why.' >&2
    exit 1
  fi
  [ $((second % 30)) -ne 27 ] || echo 'Still getting ready ...'
  sleep 3
done
docker logs --tail 20 "$NAME" >&2
echo 'The server did not get ready in 15 minutes. The lines above are its last words.' >&2
exit 1
