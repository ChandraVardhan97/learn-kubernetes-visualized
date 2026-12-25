#!/usr/bin/env bash
# Sends the same two requests to the Ingress or to the Gateway, and prints which app answered.
source "$(dirname "$0")/_common.sh"
case "${1:-}" in
  ingress) address=$(k get ingress p06 -o 'jsonpath={.status.loadBalancer.ingress[0].ip}') ;;
  gateway) address=$(k get gateway p06 -o 'jsonpath={.status.addresses[0].value}') ;;
  *) echo 'Usage: bash ask.sh ingress|gateway' >&2; exit 2 ;;
esac
[ -n "$address" ] || { echo "The $1 has no address yet." >&2; exit 1; }
for path in / /api; do
  answer=
  # A proxy can need a moment before it has the newest routes.
  for attempt in $(seq 1 30); do
    # The address belongs to Docker's network, so the request starts inside a node.
    answer=$(docker exec kv-lab-control-plane curl -fsS -m 3 -H 'Host: shop.example.test' "http://$address$path" 2>/dev/null) && break
    sleep 1
  done
  printf '%-5s answered by %s\n' "$path" "${answer:-nobody}"
done
