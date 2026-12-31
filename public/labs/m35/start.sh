#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker image inspect "$IMAGE" >/dev/null 2>&1 || echo 'Downloading the tools, about 1 GB. This happens only once and can take a few minutes.'
# The volume holds the model of the first lab. Without it, the model is downloaded now, 724 MB.
docker run -d --name "$NAME" --label lab=m35 -v "$VOLUME:/root/.cache/huggingface" \
  -e HF_HUB_OFFLINE --entrypoint sleep "$IMAGE" infinity >/dev/null
workdir=$(docker exec "$NAME" python3 -c 'import os; os.makedirs("lab", exist_ok=True); print(os.path.abspath("lab"))')
for file in shrink.py tiny.py text.txt; do docker cp "$file" "$NAME:$workdir/$file" >/dev/null; done
docker exec "$NAME" python3 lab/shrink.py get
echo 'The workshop is ready. Next: bash shrink.sh look'
