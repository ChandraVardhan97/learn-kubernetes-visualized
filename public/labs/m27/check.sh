#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m27}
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
  m27)
    check 'The shop runs' 'The shop needs a higher priority than the report. Create a PriorityClass and name it in the Pod template.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m27-shop -o jsonpath='{.status.readyReplicas}')" = 1
CHECK
    check 'The shop is more important' 'The Pod of the shop still has priority 0.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get pods -l app=m27-shop --field-selector status.phase=Running -o jsonpath='{.items[0].spec.priority}')" -gt 0
CHECK
    check 'The report still exists' 'Do not delete the report. Kubernetes should decide who has to wait.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab get deployment m27-report
CHECK
    ;;
  *)
    echo 'Choose one of: m27' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
