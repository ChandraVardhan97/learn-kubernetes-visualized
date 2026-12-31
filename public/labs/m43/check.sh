#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m43}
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
  m43)
    check 'The server has time to start' 'Add a startupProbe that asks /health and allows several minutes. patience-patch.yaml has one.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m43-model -o jsonpath='{.spec.template.spec.containers[0].startupProbe.httpGet.path}')" = /health
CHECK
    check 'The weights come from a volume that stays' 'Apply weights.yaml, wait for the Job, and patch the Deployment with shelf-patch.yaml.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m43-model -o jsonpath='{.spec.template.spec.volumes[?(@.name=="models")].persistentVolumeClaim.claimName}')" = m43-models
CHECK
    check 'The server is ready' 'Look at the events and the log of the Pod again. Is the Job m43-fetch complete?' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m43-model --timeout=60s
CHECK
    check 'It answers a question' 'Run bash ask.sh yourself and read what it says.' <<'CHECK'
bash ask.sh | grep -qi delhi
CHECK
    ;;
  *)
    echo 'Choose one of: m43' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
