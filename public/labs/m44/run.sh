#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
bash split.sh whole
bash split.sh tensor 2 || true
bash split.sh tensor 5
bash split.sh layers 5
bash split.sh tensor 5 --delay 5
bash split.sh layers 5 --delay 5
python3 plan.py llama-70b
python3 plan.py llama-70b --bits 8
python3 plan.py qwen3-235b --bits 8 --gpus 4 8
