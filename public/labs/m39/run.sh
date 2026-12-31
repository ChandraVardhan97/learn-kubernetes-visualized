#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh 64M
python3 pressure.py run crowded
bash start.sh 64M --max-num-seqs 4
python3 pressure.py run places
bash start.sh 128M
python3 pressure.py run memory
python3 pressure.py compare crowded places memory
python3 steps.py
