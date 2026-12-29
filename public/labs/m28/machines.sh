#!/usr/bin/env bash
# Makes three empty "machines" in Docker. They have Linux, containerd, kubelet and kubeadm, but no cluster.
set -euo pipefail
cd "$(dirname "$0")"
for tool in kind docker; do command -v "$tool" >/dev/null || { echo "Missing dependency: $tool" >&2; exit 2; }; done
if kind get clusters 2>/dev/null | grep -qx kv-build; then
  echo 'The machines are already there. To start again from zero, run: bash cleanup.sh' >&2
  exit 2
fi
# kind writes a kubeconfig. It goes to a temporary file, so your own settings stay as they are.
unused=$(mktemp)
trap 'rm -f "$unused"' EXIT
kind create cluster --config kind-machines.yaml --kubeconfig "$unused"
echo 'Emptying the machines, so that you can build the cluster yourself ...'
for machine in kv-build-control-plane kv-build-worker kv-build-worker2; do
  docker exec "$machine" kubeadm reset -f >/dev/null 2>&1
  docker exec "$machine" sh -c 'rm -rf /etc/cni/net.d/* && mkdir -p /lab'
done
docker exec -i kv-build-control-plane sh -c 'cat > /lab/cluster.yaml' < cluster.yaml
# A small network plugin is already on the machine. It only needs to know the range for the Pods.
docker exec kv-build-control-plane sh -c 'sed "s#{{ .PodSubnet }}#10.244.0.0/16#" /kind/manifests/default-cni.yaml > /lab/network.yaml'
echo 'Three empty machines are ready: kv-build-control-plane, kv-build-worker, kv-build-worker2'
