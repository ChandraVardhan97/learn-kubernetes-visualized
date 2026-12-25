#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
node=kv-lab-control-plane
manifest=/etc/kubernetes/manifests/kube-apiserver.yaml
backup=/etc/kubernetes/kv-lab-m22-apiserver.yaml
if ! docker exec $node test -f $backup; then
  echo 'Turning on audit logging. The API server restarts for this, which takes about a minute ...'
  docker exec $node mkdir -p /etc/kubernetes/audit /var/log/kubernetes/audit
  docker cp audit-policy.yaml $node:/etc/kubernetes/audit/policy.yaml >/dev/null
  docker exec $node cp $manifest $backup
  # Two flags, and two mounts so that the API server can see the policy and write the log.
  docker exec $node sh -c "awk '
    {print}
    /^    - kube-apiserver\$/ {
      print \"    - --audit-policy-file=/etc/kubernetes/audit/policy.yaml\"
      print \"    - --audit-log-path=/var/log/kubernetes/audit/audit.log\"
      print \"    - --audit-log-maxsize=10\"
    }
    /^    volumeMounts:\$/ {
      print \"    - {mountPath: /etc/kubernetes/audit, name: audit-policy, readOnly: true}\"
      print \"    - {mountPath: /var/log/kubernetes/audit, name: audit-log}\"
    }
    /^  volumes:\$/ {
      print \"  - {name: audit-policy, hostPath: {path: /etc/kubernetes/audit, type: Directory}}\"
      print \"  - {name: audit-log, hostPath: {path: /var/log/kubernetes/audit, type: Directory}}\"
    }' $backup > /tmp/apiserver.yaml && mv /tmp/apiserver.yaml $manifest"
fi
for attempt in $(seq 1 90); do
  docker exec $node test -f /var/log/kubernetes/audit/audit.log && k get --raw /readyz >/dev/null 2>&1 && break
  sleep 2
done
k get --raw /readyz >/dev/null
k apply -f apps.yaml
k wait --for=condition=Ready pod/m22-web pod/m22-backup pod/m22-report --timeout=180s
sleep 12
echo 'Three apps are running, and the API server keeps a record.'
