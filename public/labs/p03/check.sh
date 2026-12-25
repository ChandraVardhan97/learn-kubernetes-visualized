#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-p03}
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
  p03)
    check 'The claim has a volume' 'Compare the class the claim asks for with kubectl get storageclass.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get pvc p03 -o jsonpath='{.status.phase}')" = Bound
CHECK
    check 'The Pod can use it' 'The Pod should be running with the marker file in /data. The fix step writes it.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/p03 --timeout=20s && test "$(kubectl --context kind-kv-lab -n kv-lab exec p03 -- cat /data/marker)" = storage-ready
CHECK
    ;;
  *)
    echo 'Choose one of: p03' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
