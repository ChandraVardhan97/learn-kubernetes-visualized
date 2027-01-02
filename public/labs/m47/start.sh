#!/usr/bin/env bash
# Starts two equal servers with the same model. Each of them gets two processor cores.
#   bash start.sh           the servers read a prompt in pieces of 512 tokens
#   bash start.sh small     the servers read a prompt in pieces of 64 tokens
source "$(dirname "$0")/_common.sh"
case "${1:-normal}" in
  normal) PIECES='--batch-size 2048 --ubatch-size 512' ;;
  small) PIECES='--batch-size 64 --ubatch-size 64' ;;
  *) echo 'Use: bash start.sh, or bash start.sh small' >&2; exit 2 ;;
esac
docker rm -f $CONTAINERS >/dev/null 2>&1 || true
docker image inspect "$IMAGE" >/dev/null 2>&1 || echo 'The first time, this downloads up to 2 GB and can take 5 to 15 minutes.'
# llama.cpp has its own file format. The first start makes the file, and the volume keeps it.
docker run --rm --label lab=m47 -v "$VOLUME:/root/.cache/huggingface" -e HF_HUB_OFFLINE -e HF_HUB_DISABLE_PROGRESS_BARS=1 \
  -e "MODEL=$MODEL" -e "REVISION=$REVISION" --entrypoint bash "$IMAGE" -c '
    set -e
    cd /app
    files=/root/.cache/huggingface/kv-gguf
    mkdir -p "$files"
    [ ! -f "$files/8bit.gguf" ] || exit 0
    if [ ! -f "$files/16bit.gguf" ]; then
      folder=$(python3 -c "import os; from huggingface_hub import snapshot_download; print(snapshot_download(os.environ[\"MODEL\"], revision=os.environ[\"REVISION\"], allow_patterns=[\"config.json\", \"generation_config.json\", \"merges.txt\", \"model.safetensors\", \"special_tokens_map.json\", \"tokenizer.json\", \"tokenizer_config.json\", \"vocab.json\"]))")
      python3 convert_hf_to_gguf.py "$folder" --outtype f16 --outfile "$files/new.gguf" >/dev/null 2>&1
      mv "$files/new.gguf" "$files/16bit.gguf"
    fi
    ./llama-quantize "$files/16bit.gguf" "$files/new.gguf" Q8_0 >/dev/null 2>&1
    mv "$files/new.gguf" "$files/8bit.gguf"'
docker volume inspect "$NOTES" >/dev/null 2>&1 || docker volume create --label lab=m47 "$NOTES" >/dev/null
cores=2
[ "$(docker info -f '{{.NCPU}}')" -ge 2 ] || cores=1
# Each server has 8 places with room for 1,024 tokens each. The volume kv-notes is the road between the two servers.
port=8001
for container in $CONTAINERS; do
  docker run -d --name "$container" --label lab=m47 -p "127.0.0.1:$port:8000" --cpus "$cores" \
    -v "$VOLUME:/models:ro" -v "$NOTES:/notes" --entrypoint ./llama-server "$IMAGE" \
    -m /models/kv-gguf/8bit.gguf --host 0.0.0.0 --port 8000 --no-webui --threads "$cores" --threads-batch "$cores" \
    --parallel 8 --ctx-size 8192 --cache-ram 0 --slot-save-path /notes $PIECES >/dev/null
  port=$((port + 1))
done
for port in 8001 8002; do
  for ((second = 0; second < 180; second += 1)); do
    ! curl -sf "http://127.0.0.1:$port/health" >/dev/null || continue 2
    sleep 1
  done
  docker logs --tail 20 "kv-$([ $port = 8001 ] && echo first || echo second)" >&2
  echo 'A server did not start. The lines above may say why.' >&2
  exit 1
done
echo "Two servers are ready. They read in pieces of $([ "${1:-normal}" = small ] && echo 64 || echo 512) tokens."
