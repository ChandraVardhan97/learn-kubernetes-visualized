#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# With the rule Delete, the disk goes away together with its claim.
for volume in $(kubectl --context "$CONTEXT" get pv -l lab=m26 -o jsonpath='{.items[*].metadata.name}'); do
  kubectl --context "$CONTEXT" patch pv "$volume" --type merge -p '{"spec":{"persistentVolumeReclaimPolicy":"Delete"}}'
done
k delete pod,pvc -l lab=m26 --ignore-not-found
# A volume without an owner is not removed by itself.
for volume in $(kubectl --context "$CONTEXT" get pv -l lab=m26 -o jsonpath='{.items[?(@.status.phase=="Available")].metadata.name}'); do
  kubectl --context "$CONTEXT" delete pv "$volume"
done
