#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
for test in one prompts reuse nocache disturb guests; do
  echo "== $test"
  python3 measure.py "$test"
done
