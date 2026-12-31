#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m21-gpu}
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
  m21-gpu)
    check 'The Pod still asks for a GPU through a claim' 'Keep the claim. A Pod without it would start, but without a GPU.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get pod m21-model -o jsonpath='{.spec.resourceClaims[0].resourceClaimTemplateName}')" = m21-gpu
CHECK
    check 'The Pod runs and has its GPU' 'Compare the expression in m21-gpu with the memory in the ResourceSlices.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m21-model --timeout=20s && kubectl --context kind-kv-lab -n kv-lab logs m21-model | grep -q ^GPU_DEVICE_
CHECK
    ;;
  m21-models)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  bash ask.sh waiting
  bash ask.sh pick
)
CHECK
    ;;
  *)
    echo 'Choose one of: m21-gpu, m21-models' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
