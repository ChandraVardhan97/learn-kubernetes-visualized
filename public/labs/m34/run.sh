#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
bash tiny.sh train
bash tiny.sh teach
bash tiny.sh teach --mix
for model in raw chat mixed; do bash tiny.sh test --model "$model"; done
