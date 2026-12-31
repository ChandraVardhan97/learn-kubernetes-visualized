#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m18}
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
  m18)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  directory=$(python3 backup-path.py m18)
  test -s "$directory/kv-lab.db"
  test "$(kubectl --context kind-kv-lab -n kv-lab get configmap m18 -o jsonpath='{.data.marker}')" = captured-before-disaster
  docker exec kv-lab-control-plane test ! -e /var/lib/etcd/kv-lab.db
)
CHECK
    ;;
  m18-offline-restore)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  directory=$(python3 backup-path.py m18)
  marker=$(KUBECONFIG="$directory/recovery.kubeconfig" kubectl --context kind-kv-recovery -n kv-lab get configmap m18 -o jsonpath='{.data.marker}')
  test "$marker" = captured-before-disaster
  kubectl --context kind-kv-lab get --raw=/readyz
)
CHECK
    ;;
  *)
    echo 'Choose one of: m18, m18-offline-restore' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
