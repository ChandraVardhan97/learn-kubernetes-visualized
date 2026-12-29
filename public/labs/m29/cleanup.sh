#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# The worker, in case the door was left open.
node=kv-lab-worker2
if docker exec $node grep -q 'mode: AlwaysAllow' /var/lib/kubelet/config.yaml || docker exec $node sh -c 'grep -A1 "^  anonymous:" /var/lib/kubelet/config.yaml | grep -q "enabled: true"'; then
  docker exec $node sed -i -e '/^  anonymous:/,/enabled:/s/enabled: true/enabled: false/' -e 's/^  mode: AlwaysAllow/  mode: Webhook/' /var/lib/kubelet/config.yaml
  docker exec $node systemctl restart kubelet
fi
docker exec $node systemctl is-active --quiet kubelet || docker exec $node systemctl restart kubelet
k wait node/$node --for=condition=Ready --timeout=120s
k delete deployment,replicaset,pod,role,rolebinding -l lab=m29 --ignore-not-found --timeout=90s
k delete rolebinding m29-bakers --ignore-not-found
k delete csr -l lab=m29 --ignore-not-found
rm -f asha.key asha.csr asha.crt ca.crt asha.kubeconfig
