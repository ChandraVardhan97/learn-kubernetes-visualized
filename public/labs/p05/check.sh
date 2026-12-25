#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-p05}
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
  p05)
    check 'Both Pods stay up' 'Read what the app says before it stops: kubectl logs deployment/p05 --previous.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab rollout status deployment/p05 --timeout=30s
CHECK
    check 'The setting comes from the ConfigMap' 'The app reads its settings from ConfigMap p05-settings. Look closely at the names in it.' <<'CHECK'
test -n "$(kubectl --context kind-kv-lab -n kv-lab get configmap p05-settings -o jsonpath='{.data.DATABASE_URL}')"
CHECK
    ;;
  *)
    echo 'Choose one of: p05' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
