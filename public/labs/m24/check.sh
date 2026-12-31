#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m24}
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
  m24)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  page=
  for attempt in $(seq 1 30); do
    page=$(kubectl --context kind-kv-lab -n kv-lab exec m24-client -- wget -qO- -T 5 http://m24) || true
    [ "$page" = 'Menu 2: mango curry' ] && break
    sleep 1
  done
  printf '%s\n' "$page"
  test "$page" = 'Menu 2: mango curry'
)
CHECK
    ;;
  *)
    echo 'Choose one of: m24' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
