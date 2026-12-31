#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m32}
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
  m32)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  curl -sf http://127.0.0.1:8000/v1/models | grep -F '"id":"HuggingFaceTB/SmolLM2-360M-Instruct"'
  python3 ask.py 'What does a waiter do? Answer in one sentence.' | grep -F 'First piece after'
  docker port kv-model | grep -Fx '8000/tcp -> 127.0.0.1:8000'
)
CHECK
    ;;
  *)
    echo 'Choose one of: m32' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
