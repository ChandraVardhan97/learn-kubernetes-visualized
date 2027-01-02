#!/usr/bin/env bash
# Installs one add-on and waits until it answers. Try: bash install.sh groups
source "$(dirname "$0")/_common.sh"
all() { kubectl --context "$CONTEXT" "$@"; }
case "${1:-}" in
  groups) namespace=lws-system deployment=lws-controller-manager url=https://github.com/kubernetes-sigs/lws/releases/download/v1.1.0/manifests.yaml ;;
  queue) namespace=kueue-system deployment=kueue-controller-manager url=https://github.com/kubernetes-sigs/kueue/releases/download/v0.21.2/manifests.yaml ;;
  *) echo 'Choose one: groups (LeaderWorkerSet 1.1.0) or queue (Kueue 0.21.2)' >&2; exit 2 ;;
esac
all apply --server-side -f "$url" >/dev/null
# One copy of the controller is enough for a practice cluster.
all -n "$namespace" scale deployment "$deployment" --replicas=1 >/dev/null
echo "Installed. Waiting until $deployment is ready ..."
all -n "$namespace" rollout status deployment "$deployment" --timeout=300s
# Ready does not mean that the API server can already reach it. So try a harmless request.
for attempt in $(seq 1 30); do
  if k apply --dry-run=server -f group.yaml >/dev/null 2>&1; then echo 'It answers.'; exit 0; fi
  sleep 2
done
echo "$deployment does not answer. Look at its log." >&2
exit 1
