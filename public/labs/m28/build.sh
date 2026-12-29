#!/usr/bin/env bash
# Builds the cluster on the empty machines: init, network, one worker. The lesson explains each step.
set -euo pipefail
admin() { docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl "$@"; }
docker exec kv-build-control-plane kubeadm init --config /lab/cluster.yaml --ignore-preflight-errors=all
admin apply -f /lab/network.yaml
admin wait --for=condition=Ready node/kv-build-control-plane --timeout=180s
join=$(docker exec kv-build-control-plane kubeadm token create --print-join-command 2>/dev/null)
# The command is one line of words, so it must not be quoted here.
# shellcheck disable=SC2086
docker exec kv-build-worker $join --ignore-preflight-errors=all
admin wait --for=condition=Ready node/kv-build-worker --timeout=180s
admin get nodes
echo 'Your own cluster is running.'
