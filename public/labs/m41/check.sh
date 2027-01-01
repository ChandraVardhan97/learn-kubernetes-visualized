#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m41}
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
  m41)
    check 'Everything this lab asks for is in place' 'Go through the steps again. The page of this lab on the site shows what to look for in each output.' <<'CHECK'
(
  set -euo pipefail
  python3 jobs.py compare first last | grep -E 'reused, % +0.00 +[5-9][0-9]'
  python3 jobs.py compare 16bit 8bit 4bit guess | grep -F 'Tell a story'
  python3 quality.py compare 16bit 4bit | grep -F 'got worse'
  python3 load.py compare plain guess | grep -F 'All tokens per second'
)
CHECK
    ;;
  *)
    echo 'Choose one of: m41' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
