#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
for try in 1 2 3; do
  k apply -f resources.yaml
  reason=
  for attempt in $(seq 1 60); do
    reason=$(k get pod m17-oom -o jsonpath='{.status.containerStatuses[0].state.terminated.reason}')
    [ -n "$reason" ] && break
    sleep 1
  done
  [ "$reason" = OOMKilled ] && break
  # Now and then the node misses the memory kill and only writes "Error". Then run the Pod again.
  [ "$try" = 3 ] || k delete pod m17-oom --ignore-not-found
done
[ "$reason" = OOMKilled ] || { k describe pod m17-oom; echo 'Expected OOMKilled; inspect runtime accounting.' >&2; exit 1; }
k get pod m17-oom -o yaml
kubectl --context kind-kv-lab get nodes
