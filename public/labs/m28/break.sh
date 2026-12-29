#!/usr/bin/env bash
# Damages the control plane of the kv-build machines, and only that one.
set -euo pipefail
docker exec kv-build-control-plane sh -c '
  set -e
  mkdir -p /lab
  cp /etc/kubernetes/manifests/kube-apiserver.yaml /lab/kube-apiserver.before
  sed -i "s#--etcd-servers=https://127.0.0.1:2379#--etcd-servers=https://127.0.0.1:2378#" /etc/kubernetes/manifests/kube-apiserver.yaml
  grep -q "127.0.0.1:2378" /etc/kubernetes/manifests/kube-apiserver.yaml
'
echo 'Waiting until the control plane is really down ...'
for attempt in $(seq 1 40); do
  docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl --request-timeout=3s get --raw=/readyz >/dev/null 2>&1 || {
    echo 'The API of kv-build does not answer any more. Find out why.'
    exit 0
  }
  sleep 3
done
echo 'The API still answers. Run this script again.' >&2
exit 1
