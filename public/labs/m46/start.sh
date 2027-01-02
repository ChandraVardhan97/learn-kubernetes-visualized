#!/usr/bin/env bash
# Starts four pretended model servers, and Envoy as the gateway in front of them.
source "$(dirname "$0")/_common.sh"
docker rm -f $CONTAINERS >/dev/null 2>&1 || true
docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create --label lab=m46 "$NETWORK" >/dev/null
for server in $SERVERS; do
  # Each server works on 2 guests at a time. It reads 2,000 tokens per second and writes 100 per second for each guest.
  # Its cache has 80 blocks of 64 tokens, which is enough for three of our long texts.
  docker run -d --name "$server" --label lab=m46 --network "$NETWORK" -e POD_NAME="$server" -e POD_IP=127.0.0.1 "$SIMULATOR" \
    --model=practice-model --port=8000 --mode=echo --max-model-len=4096 --max-num-seqs=2 \
    --latency-calculator=per-token --prefill-time-per-token=500us --inter-token-latency=10ms \
    --enable-kvcache --block-size=64 --kv-cache-size=80 >/dev/null
done
docker create --name kv-gateway --label lab=m46 --network "$NETWORK" -p 127.0.0.1:8081:8081 "$GATEWAY" \
  -c /etc/envoy/envoy.yaml --log-level error --concurrency 2 >/dev/null
# The gateway runs as a user without rights, so this user must be able to read the file.
settings=$(mktemp -d)
trap 'rm -rf "$settings"' EXIT
install -m 644 envoy.yaml "$settings/envoy.yaml"
docker cp "$settings/envoy.yaml" kv-gateway:/etc/envoy/envoy.yaml >/dev/null
docker start kv-gateway >/dev/null
echo 'Four servers and a gateway are running. Nobody chooses yet.'
bash route.sh turns
