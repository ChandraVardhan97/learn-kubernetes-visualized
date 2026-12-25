#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m22-node}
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
  m22-node)
    check 'The kubelet on kv-lab-worker2 keeps running' 'Read the last lines of the kubelet: docker exec kv-lab-worker2 journalctl -u kubelet -n 60 --no-pager' <<'CHECK'
docker exec kv-lab-worker2 systemctl is-active --quiet kubelet && sleep 3 && docker exec kv-lab-worker2 systemctl is-active --quiet kubelet
CHECK
    check 'The node is Ready' 'A repaired kubelet needs a few seconds to report. If it does not, look at its log again.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready node/kv-lab-worker2 --timeout=60s
CHECK
    ;;
  m22-audit)
    check 'The app that reads all the time is refused' 'Run bash who.sh to see who reads the Secret. Then look for the binding that allows it.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i get secret/m22-payroll --as=system:serviceaccount:kv-lab:m22-report)" = no
CHECK
    check 'm22-backup may still read the Secret' 'Only one of the apps should lose its access. Run bash start-audit.sh again to bring the binding back.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i get secret/m22-payroll --as=system:serviceaccount:kv-lab:m22-backup)" = yes
CHECK
    check 'The API server still keeps a record' 'Audit logging has to stay on. Run bash start-audit.sh again.' <<'CHECK'
docker exec kv-lab-control-plane grep -q audit-policy-file /etc/kubernetes/manifests/kube-apiserver.yaml
CHECK
    ;;
  *)
    echo 'Choose one of: m22-node, m22-audit' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
