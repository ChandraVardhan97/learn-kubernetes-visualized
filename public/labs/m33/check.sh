#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m33}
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
  m33)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  python3 look.py tokens 'The Mango Tree serves biryani.' | grep -F ' 9 tokens'
  python3 look.py prompt 'What does a waiter do?' | grep -F 'You are a helpful AI assistant named SmolLM'
  python3 look.py draw 'Name a dish with mango. Answer in one short sentence.' --temperature 1 --top-p 0.1 | grep -F '1 different first tokens in 50 draws'
  python3 look.py ask 'List five dishes, one per line, numbered.' --stop '4.' | grep -F 'stop_reason: 4.'
  python3 look.py ask 'What does a waiter do? Answer in one sentence.' --max-tokens 8 | grep -F 'finish_reason: length'
)
CHECK
    ;;
  *)
    echo 'Choose one of: m33' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
