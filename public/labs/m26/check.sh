#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m26}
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
  m26)
    check 'The claim is Bound' 'Remove claimRef from the volume. Then create the claim m26 with the volumeName of this volume.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get pvc m26 -o jsonpath='{.status.phase}')" = Bound
CHECK
    check 'It is the old volume' 'The claim got a new, empty disk. Delete it, and write volumeName into the claim.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get pvc m26 -o jsonpath='{.spec.volumeName}')" = "$(kubectl --context kind-kv-lab get pv -l lab=m26 -o jsonpath='{.items[0].metadata.name}')"
CHECK
    check 'The order is back' 'Start the Pod from reader.yaml. It reads /data/orders.txt.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab exec m26 -- grep -F 'order 1: mango curry' /data/orders.txt
CHECK
    ;;
  *)
    echo 'Choose one of: m26' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
