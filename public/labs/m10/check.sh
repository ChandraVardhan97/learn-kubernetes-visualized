#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m10}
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
  m10)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m10-0 --timeout=90s
  kubectl --context kind-kv-lab -n kv-lab rollout status daemonset/m10-agent --timeout=90s
  kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Complete job/m10-job --timeout=90s
  test "$(kubectl --context kind-kv-lab -n kv-lab get cronjob m10-schedule -o jsonpath='{.spec.suspend}')" = true
)
CHECK
    ;;
  *)
    echo 'Choose one of: m10' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
