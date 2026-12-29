#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
k apply -f claim.yaml -f reader.yaml
wait_ready m26
k exec m26 -- sh -c 'echo "order 1: mango curry" > /data/orders.txt'
volume=$(k get pvc m26 -o jsonpath='{.spec.volumeName}')
kubectl --context "$CONTEXT" label pv "$volume" lab=m26 --overwrite
# Keep the disk when its claim is deleted.
kubectl --context "$CONTEXT" patch pv "$volume" --type merge -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'
# The accident: somebody deletes the claim and creates it again.
k delete pod m26 --wait=true
k delete pvc m26 --wait=true
kubectl --context "$CONTEXT" wait --for=jsonpath='{.status.phase}'=Released "pv/$volume" --timeout=60s
echo 'The claim was deleted. The volume is Released, and the order is still on it.'
