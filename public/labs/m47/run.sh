#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
python3 share.py move
for plan in together split rule; do python3 share.py texts "$plan"; done
for plan in together rule; do python3 share.py chat "$plan"; done
bash start.sh small
python3 share.py texts together --name small
python3 share.py verdict
