#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
node=kv-lab-worker2
k wait node/$node --for=condition=Ready --timeout=60s
k apply -f web.yaml
k rollout status deployment/m22-web --timeout=180s
# Something goes wrong on the machine. Try to find out what without reading this line.
docker exec $node sh -c 'sed -i s#pki/ca.crt#pki/cluster-ca.crt# /var/lib/kubelet/config.yaml && systemctl restart kubelet'
echo "Waiting for the control plane to notice. That takes up to a minute ..."
k wait node/$node --for='jsonpath={.status.conditions[?(@.type=="Ready")].status}=Unknown' --timeout=180s
