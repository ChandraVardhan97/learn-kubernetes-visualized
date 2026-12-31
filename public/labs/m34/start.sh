#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker image inspect "$IMAGE" >/dev/null 2>&1 || echo 'Downloading the image, about 2 GB. This happens only once and can take 5 to 15 minutes.'
# This image holds PyTorch. We do not start its model server, so the container only waits.
# Without a network, nothing can be downloaded or sent while you train.
docker run -d --name "$NAME" --label lab=m34 --network none --entrypoint sleep "$IMAGE" infinity >/dev/null
docker exec "$NAME" python3 -c 'import os; os.makedirs("lab", exist_ok=True)'
workdir=$(docker exec "$NAME" python3 -c 'import os; print(os.path.abspath("lab"))')
docker cp tiny.py "$NAME:$workdir/tiny.py" >/dev/null
echo 'The workshop is ready. Next: bash tiny.sh text'
