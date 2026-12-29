#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m29}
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
  m29)
    check 'Asha can sign in as herself' 'Approve m29-asha, then run bash badge.sh. It writes the file asha.kubeconfig.' <<'CHECK'
test "$(kubectl --kubeconfig asha.kubeconfig auth whoami -o jsonpath='{.status.userInfo.username}')" = asha
CHECK
    check 'She may look at the Pods in kv-lab, but not delete them' 'A badge alone opens nothing. The ClusterRole view fits, with a RoleBinding for the group bakers.' <<'CHECK'
test "$(kubectl --kubeconfig asha.kubeconfig auth can-i list pods -n kv-lab)" = yes && test "$(kubectl --kubeconfig asha.kubeconfig auth can-i delete pods -n kv-lab)" = no
CHECK
    check 'She sees nothing in other namespaces' 'Use a RoleBinding in kv-lab, not a ClusterRoleBinding.' <<'CHECK'
test "$(kubectl --kubeconfig asha.kubeconfig auth can-i list pods -n kube-system)" = no
CHECK
    check 'The dangerous request was denied' 'Read the subject of m29-helper. Then use kubectl certificate deny.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab get csr m29-helper -o jsonpath='{.status.conditions[*].type}' | grep -qx Denied
CHECK
    ;;
  m29-kubelet)
    check 'No kubelet answers a stranger' 'Run bash rattle.sh. Every node should say 401. After a change, restart the kubelet.' <<'CHECK'
test "$(bash rattle.sh | awk '{print $2}' | sort -u | xargs)" = 401
CHECK
    check 'The kubelet asks the API server what somebody may do' 'Set the mode under authorization to Webhook. AlwaysAllow lets everybody with a certificate do everything.' <<'CHECK'
docker exec kv-lab-worker2 grep -q '^  mode: Webhook' /var/lib/kubelet/config.yaml
CHECK
    check 'All nodes are Ready' 'Look at the log of the kubelet: docker exec kv-lab-worker2 journalctl -u kubelet -n 30 --no-pager' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready nodes --all --timeout=60s
CHECK
    ;;
  *)
    echo 'Choose one of: m29, m29-kubelet' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
