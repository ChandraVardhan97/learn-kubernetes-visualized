#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m12}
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
  m12)
    check 'The crashing Pod is untouched' 'This lab asks you to leave m12-crash alone. Start again and fix only the requests.' <<'CHECK'
kubectl --context kind-kv-lab -n kv-lab get pod m12-crash
CHECK
    check 'The web Pods are ready' 'The Pods were healthy at the start. Clean up, start again, and leave them alone.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m12 -o jsonpath='{.status.readyReplicas}')" = 2
CHECK
    check 'Requests get an answer' 'Follow the request: the name, the Service, its endpoints, then the port on the Pod.' <<'CHECK'
result=
for attempt in $(seq 1 8); do
  result=$(kubectl --context kind-kv-lab -n kv-lab exec m12-client -- sh -c 'if wget -qO- -T 2 http://m12 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
  [ "$result" = HTTP_OK ] && break
  sleep 1
done
printf "%s\n" "$result"
test "$result" = HTTP_OK
CHECK
    ;;
  *)
    echo 'Choose one of: m12' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
