#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker image inspect "$IMAGE" >/dev/null 2>&1 || echo 'Downloading the image, about 2 GB. This happens only once and can take 5 to 15 minutes.'
# This image holds Python and PyTorch. We do not start its model server, so the container only waits.
# 127.0.0.1 keeps the door closed to the rest of your network.
docker run -d --name "$NAME" --label lab=m40 -p 127.0.0.1:8000:8000 -v "$VOLUME:/root/.cache/huggingface" \
  -e HF_HUB_OFFLINE --entrypoint sleep "$IMAGE" infinity >/dev/null
docker exec "$NAME" python3 -c 'import os; os.makedirs("lab", exist_ok=True)'
# The volume holds the model of the first lab. Without it, the model is downloaded now, 724 MB.
docker exec -e HF_HUB_DISABLE_PROGRESS_BARS=1 "$NAME" python3 -c "
from huggingface_hub import hf_hub_download
for file in ('config.json', 'tokenizer.json', 'model.safetensors'):
    hf_hub_download('$MODEL', file, revision='$REVISION')"
echo 'The workshop is ready. Next: bash engine.sh 1'
