#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
k delete ingress p06 --ignore-not-found --timeout=60s
if k get crd gateways.gateway.networking.k8s.io >/dev/null 2>&1; then
  k delete httproute,gateway -l lab=p06 --ignore-not-found --timeout=60s
  # The controller made one more Gateway for the Ingress, and removes it now.
  for attempt in $(seq 1 60); do
    [ -z "$(k get gateways -o name)" ] && break
    sleep 1
  done
fi
docker rm -f kv-lab-gateway >/dev/null 2>&1 || true
proxies=$(docker ps -aq --filter name=^kindccm- --filter label=io.x-k8s.cloud-provider-kind.cluster=kv-lab)
[ -z "$proxies" ] || docker rm -f $proxies >/dev/null
k delete deployment,service -l lab=p06 --ignore-not-found --timeout=90s
k delete ingressclass,gatewayclass cloud-provider-kind --ignore-not-found --timeout=60s 2>/dev/null || true
k get crd -o name | grep 'gateway.networking.k8s.io$' | xargs -r kubectl --context "$CONTEXT" delete --timeout=60s
