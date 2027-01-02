#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker image inspect "$IMAGE" >/dev/null 2>&1 || echo 'Downloading the image, about 2 GB. This happens only once and can take 5 to 15 minutes.'
# We use PyTorch from this image, and not its model server, so the container only waits.
# The volume holds the model of the first lab. Without it, the model is downloaded now, 724 MB.
docker run -d --name "$NAME" --label lab=m44 --shm-size 1g -v "$VOLUME:/root/.cache/huggingface" \
  -e HF_HUB_OFFLINE --entrypoint sleep "$IMAGE" infinity >/dev/null
docker exec "$NAME" python3 -c 'import os; os.makedirs("lab", exist_ok=True)'
workdir=$(docker exec "$NAME" python3 -c 'import os; print(os.path.abspath("lab"))')
docker cp split.py "$NAME:$workdir/split.py" >/dev/null
docker exec -e HF_HUB_DISABLE_PROGRESS_BARS=1 "$NAME" python3 -c '
from huggingface_hub import hf_hub_download
for name in ("config.json", "tokenizer.json", "model.safetensors"):
    hf_hub_download("HuggingFaceTB/SmolLM2-360M-Instruct", name, revision="a10cc1512eabd3dde888204e902eca88bddb4951")'
echo 'The workshop is ready. Next: bash split.sh whole'
