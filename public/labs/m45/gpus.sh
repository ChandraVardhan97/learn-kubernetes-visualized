#!/usr/bin/env bash
# Tells Kubernetes that each worker node has two GPUs. They do not exist. It can only count them.
source "$(dirname "$0")/_common.sh"
for node in kv-lab-worker kv-lab-worker2; do
  kubectl --context "$CONTEXT" patch node "$node" --subresource=status --type=json \
    -p '[{"op":"add","path":"/status/capacity/example.com~1gpu","value":"2"}]' >/dev/null
done
for node in kv-lab-worker kv-lab-worker2; do
  kubectl --context "$CONTEXT" wait node "$node" --for='jsonpath={.status.allocatable.example\.com/gpu}=2' --timeout=60s >/dev/null
  echo "$node: 2 GPUs"
done
