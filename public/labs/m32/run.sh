#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
bash start.sh
curl -s "$URL/v1/models" | python3 -m json.tool
python3 ask.py 'What does a waiter do? Answer in one sentence.'
docker logs --tail 5 "$NAME"
