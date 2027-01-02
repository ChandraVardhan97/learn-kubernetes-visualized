#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
python3 traffic.py new repeat
for plan in queue cache; do bash route.sh "$plan"; python3 traffic.py new repeat rush; done
bash route.sh both
python3 traffic.py exam
