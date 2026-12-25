#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-p04}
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
  p04)
    check 'The account can read that ConfigMap' 'A RoleBinding only works in its own namespace. Create one next to the ConfigMap.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab-p04-target get cm p04-status --as=system:serviceaccount:kv-lab:p04-reader -o jsonpath='{.data.environment}')" = teaching
CHECK
    check 'It still cannot read or change anything else' 'Your Role allows too much. Name the one ConfigMap and allow only get.' <<'CHECK'
for question in 'get configmaps/another' 'update configmaps/p04-status' 'get secrets'; do test "$(kubectl --context kind-kv-lab -n kv-lab-p04-target auth can-i $question --as=system:serviceaccount:kv-lab:p04-reader)" = no; done
CHECK
    ;;
  *)
    echo 'Choose one of: p04' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
