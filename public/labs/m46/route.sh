#!/usr/bin/env bash
# Starts the endpoint picker with one of the plans in this folder. Try: bash route.sh queue
source "$(dirname "$0")/_common.sh"
plan=${1:-}
[ -f "plan-$plan.yaml" ] || { echo "Choose a plan: $(ls plan-*.yaml | sed 's/plan-//;s/.yaml//' | tr '\n' ' ')" >&2; exit 2; }
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
cp "plan-$plan.yaml" "$folder/config.yaml"
# Without Kubernetes, the picker reads the addresses of the servers from a file.
echo 'endpoints:' > "$folder/endpoints.yaml"
for server in $SERVERS; do
  address=$(docker inspect "$server" -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}')
  printf '  - {name: %s, address: %s, port: "8000"}\n' "$server" "$address" >> "$folder/endpoints.yaml"
done
chmod -R a+rX "$folder"
docker rm -f kv-picker >/dev/null 2>&1 || true
docker create --name kv-picker --label lab=m46 --network "$NETWORK" "$PICKER" \
  --config-file=/etc/epp/config.yaml --pool-name=practice --pool-namespace=default \
  --secure-serving=false --health-checking=true --v=1 >/dev/null
docker cp "$folder/." kv-picker:/etc/epp >/dev/null
docker start kv-picker >/dev/null
python3 traffic.py ready || { for name in kv-gateway kv-picker; do docker logs --tail 5 "$name" >&2; done; exit 1; }
echo "The picker uses plan $plan."
