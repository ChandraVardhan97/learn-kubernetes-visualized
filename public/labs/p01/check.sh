#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-p01}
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
  p01)
    check 'The Service still looks for the same Pods' 'The selector and port 80 were right. Put them back and look further.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get service p01 -o jsonpath='{.spec.selector.app}:{.spec.ports[0].port}')" = p01:80
CHECK
    check 'Requests get an answer' 'Follow the request: the name, the Service, its endpoints, then the port on the Pod.' <<'CHECK'
result=
for attempt in $(seq 1 8); do
  result=$(kubectl --context kind-kv-lab -n kv-lab exec p01-client -- sh -c 'if wget -qO- -T 2 http://p01 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
  [ "$result" = HTTP_OK ] && break
  sleep 1
done
printf "%s\n" "$result"
test "$result" = HTTP_OK
CHECK
    ;;
  *)
    echo 'Choose one of: p01' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
