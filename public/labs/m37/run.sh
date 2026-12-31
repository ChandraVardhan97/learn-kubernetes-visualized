#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
python3 fit.py models
python3 fit.py table
python3 fit.py table --bits 8
python3 fit.py lab --cache 64
bash start.sh 64M
python3 fill.py 2
python3 fill.py 3
