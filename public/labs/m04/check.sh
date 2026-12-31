#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m04}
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
  m04)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  test "$(kubectl --context kind-kv-lab -n kv-lab get pod m04 -o jsonpath='{.status.initContainerStatuses[0].state.terminated.exitCode}')" = 0
  app=$(kubectl --context kind-kv-lab -n kv-lab exec m04 -c app -- cat /work/ready)
  companion=$(kubectl --context kind-kv-lab -n kv-lab exec m04 -c companion -- cat /work/ready)
  test "$app" = prepared
  test "$companion" = "$app"
)
CHECK
    ;;
  *)
    echo 'Choose one of: m04' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
