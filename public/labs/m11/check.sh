#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m11}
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
  m11)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  identity=system:serviceaccount:kv-lab:m11-reader
  test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i list pods --as="$identity")" = yes
  test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i get secrets --as="$identity")" = no
  test "$(kubectl --context kind-kv-lab -n kv-lab exec m11 -- id -u)" = 1000
  test "$(kubectl --context kind-kv-lab -n kv-lab get pod m11 -o jsonpath='{.spec.automountServiceAccountToken}')" = false
)
CHECK
    ;;
  *)
    echo 'Choose one of: m11' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
