#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
image=registry.k8s.io/cloud-provider-kind/cloud-controller-manager:v0.12.0@sha256:1b97632e5dfec8f83c7e970cf18cedb9e6b707e272011d712cabf6ab59d323c9
if ! docker container inspect kv-lab-gateway >/dev/null 2>&1; then
  echo 'Starting a controller that understands both Ingress and Gateway API ...'
  # It manages kind clusters from outside, so it needs the Docker socket. cleanup.sh removes it.
  docker run -d --name kv-lab-gateway --network kind -v /var/run/docker.sock:/var/run/docker.sock "$image" >/dev/null
fi
echo 'Waiting for it to install the Gateway API ...'
for attempt in $(seq 1 120); do
  k get ingressclass,gatewayclass cloud-provider-kind >/dev/null 2>&1 && break
  sleep 2
done
k apply -f app.yaml -f ingress.yaml
k rollout status deployment/p06-shop --timeout=180s
k rollout status deployment/p06-api --timeout=180s
echo 'Waiting for the address of the Ingress ...'
k wait ingress/p06 --for='jsonpath={.status.loadBalancer.ingress[0].ip}' --timeout=240s
