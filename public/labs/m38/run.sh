#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
python3 load.py lie
python3 load.py sweep
python3 load.py run baseline
python3 load.py run again
python3 load.py compare baseline again
python3 quality.py test long
python3 quality.py test short --menu short
python3 quality.py compare long short
python3 metrics.py
for server in a b c; do
  echo "== Server $server"
  bash start.sh "$server"
  python3 metrics.py
done
