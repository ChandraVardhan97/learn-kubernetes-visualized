#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m28}
failed=0
check() {
  if bash -c "$(cat)" >/dev/null 2>&1; then
    printf '  ok       %s\n' "$1"
  else
    printf '  not yet  %s\n           %s\n' "$1" "$2"
    failed=1
  fi
}
echo "Checking $lab ..."
case "$lab" in
  m28)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl wait --for=create node/kv-build-worker --timeout=60s
  docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl wait --for=condition=Ready node/kv-build-control-plane node/kv-build-worker --timeout=180s
  docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl rollout status -n kube-system deployment/coredns --timeout=180s
  docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl get nodes
)
CHECK
    ;;
  m28-repair)
    check 'The API server answers' 'Look at the containers with crictl ps -a, then read the log of the API server under /var/log/pods/.' <<'CHECK'
docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl --request-timeout=5s get --raw=/readyz
CHECK
    check 'Both nodes are Ready' 'As soon as the API server answers, the nodes report again. Give them a minute.' <<'CHECK'
docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl --request-timeout=5s wait --for=condition=Ready node/kv-build-control-plane node/kv-build-worker --timeout=60s
CHECK
    check 'There is no copy in the manifests folder' 'The kubelet starts every file in this folder. Move your copy to /root.' <<'CHECK'
test "$(docker exec kv-build-control-plane ls -A /etc/kubernetes/manifests | xargs)" = 'etcd.yaml kube-apiserver.yaml kube-controller-manager.yaml kube-scheduler.yaml'
CHECK
    ;;
  *)
    echo 'Choose one of: m28, m28-repair' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
