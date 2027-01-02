#!/usr/bin/env bash
# Removes the groups, the queue, Kueue, LeaderWorkerSet and the pretended GPUs.
source "$(dirname "$0")/_common.sh"
all() { kubectl --context "$CONTEXT" "$@"; }
if all get crd leaderworkersets.leaderworkerset.x-k8s.io >/dev/null 2>&1; then
  k delete leaderworkerset -l lab=m45 --ignore-not-found --timeout=90s
fi
k wait --for=delete pod -l lab=m45 --timeout=90s 2>/dev/null || true
if all get crd clusterqueues.kueue.x-k8s.io >/dev/null 2>&1; then
  k delete localqueue -l lab=m45 --ignore-not-found --timeout=90s
  all delete clusterqueue,resourceflavor -l lab=m45 --ignore-not-found --timeout=90s
fi
k delete configmap -l lab=m45 --ignore-not-found
# The add-ons answer for every new Pod in the cluster. So remove them completely.
for url in https://github.com/kubernetes-sigs/kueue/releases/download/v0.21.2/manifests.yaml \
  https://github.com/kubernetes-sigs/lws/releases/download/v1.1.0/manifests.yaml; do
  all delete --ignore-not-found --timeout=180s -f "$url" >/dev/null
done
for node in kv-lab-worker kv-lab-worker2; do
  all patch node "$node" --subresource=status --type=json -p '[{"op":"remove","path":"/status/capacity/example.com~1gpu"}]' >/dev/null 2>&1 || true
done
echo 'The cluster is as it was before this lab.'
