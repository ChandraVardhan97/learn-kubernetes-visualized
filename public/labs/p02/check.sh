#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-p02}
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
  p02)
    check 'The worker is still reserved' 'Keep the taint. Give this one Pod permission instead.' <<'CHECK'
kubectl --context kind-kv-lab get node kv-lab-worker -o jsonpath='{.spec.taints[*].key}' | grep -q labs.kv.example/p02
CHECK
    check 'The Pod runs on that worker' 'Read the FailedScheduling event: kubectl describe pod p02.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/p02 --timeout=20s && test "$(kubectl --context kind-kv-lab -n kv-lab get pod p02 -o jsonpath='{.spec.nodeName}')" = kv-lab-worker
CHECK
    ;;
  *)
    echo 'Choose one of: p02' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
