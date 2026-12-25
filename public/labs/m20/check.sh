#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m20-stateless}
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
  m20-stateless)
    check 'The web Pods are ready' 'The Pods were healthy at the start. Clean up, start again, and leave them alone.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m20-web -o jsonpath='{.status.readyReplicas}')" = 2
CHECK
    check 'Requests get an answer' 'Follow the request: the name, the Service, its endpoints, then the port on the Pod.' <<'CHECK'
result=
for attempt in $(seq 1 8); do
  result=$(kubectl --context kind-kv-lab -n kv-lab exec m20-client -- sh -c 'if wget -qO- -T 2 http://m20-web >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
  [ "$result" = HTTP_OK ] && break
  sleep 1
done
printf "%s\n" "$result"
test "$result" = HTTP_OK
CHECK
    ;;
  m20-stateful)
    check 'The restored file is on the volume, in the new Pod' 'Copy the backup into /data/orders.csv, then replace the Pod and look again.' <<'CHECK'
bash capstone-stateful.sh verify
CHECK
    ;;
  *)
    echo 'Choose one of: m20-stateless, m20-stateful' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
