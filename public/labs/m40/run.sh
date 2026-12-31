#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
bash engine.sh 1 2 3 || true
[ -f my_engine.py ] || cp engine.py my_engine.py
cp engine_solution.py engine.py
bash engine.sh 1 2 3
bash engine.sh serve
python3 load.py run tiny --rounds 1
