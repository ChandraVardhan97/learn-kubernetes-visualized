#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# The worker, in case the node lab was left half done.
if docker exec kv-lab-worker2 grep -q pki/cluster-ca.crt /var/lib/kubelet/config.yaml; then
  docker exec kv-lab-worker2 sed -i 's#pki/cluster-ca.crt#pki/ca.crt#' /var/lib/kubelet/config.yaml
fi
docker exec kv-lab-worker2 systemctl is-active --quiet kubelet || docker exec kv-lab-worker2 systemctl restart kubelet
k wait node/kv-lab-worker2 --for=condition=Ready --timeout=120s
k delete deployment,pod,secret,serviceaccount,rolebinding,role -l lab=m22 --ignore-not-found --timeout=90s
# The API server, if the audit lab changed it.
if docker exec kv-lab-control-plane test -f /etc/kubernetes/kv-lab-m22-apiserver.yaml; then
  echo 'Turning audit logging off again. The API server restarts once more ...'
  docker exec kv-lab-control-plane sh -c 'mv /etc/kubernetes/kv-lab-m22-apiserver.yaml /etc/kubernetes/manifests/kube-apiserver.yaml && rm -rf /etc/kubernetes/audit'
  for attempt in $(seq 1 90); do
    pod=$(k -n kube-system get pod kube-apiserver-kv-lab-control-plane -o json 2>/dev/null || true)
    if [ -n "$pod" ] && ! grep -q audit-policy-file <<<"$pod" && grep -q '"ready": true' <<<"$pod"; then break; fi
    sleep 2
  done
  docker exec kv-lab-control-plane rm -rf /var/log/kubernetes/audit
  k get --raw /readyz >/dev/null
fi
