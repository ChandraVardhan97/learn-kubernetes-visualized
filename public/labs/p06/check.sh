#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-p06}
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
  p06)
    check 'The Gateway sends /api to the API app' 'Compare the paths in ingress.yaml with the rules of the HTTPRoute.' <<'CHECK'
bash ask.sh gateway | grep -q '^/api *answered by api$'
CHECK
    check 'Every other path still goes to the shop' 'Keep the rule for / next to the new one.' <<'CHECK'
bash ask.sh gateway | grep -q '^/ *answered by shop$'
CHECK
    check 'The Ingress is gone' 'Delete the Ingress once the Gateway gives the same answers.' <<'CHECK'
test -z "$(kubectl --context kind-kv-lab -n kv-lab get ingress p06 --ignore-not-found -o name)"
CHECK
    ;;
  *)
    echo 'Choose one of: p06' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
