#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# Your engine.py stays on your computer. This copies it into the container and runs it there.
docker container inspect "$NAME" >/dev/null 2>&1 || { echo 'Run start.sh first.' >&2; exit 2; }
workdir=$(docker exec "$NAME" python3 -c 'import os; print(os.path.abspath("lab"))')
for file in model.py engine.py check_engine.py server.py; do docker cp "$file" "$NAME:$workdir/$file" >/dev/null; done
if [ "${1:-}" != serve ]; then
  docker exec "$NAME" python3 lab/check_engine.py "$@"
  exit
fi
docker exec "$NAME" pkill -f lab/server.py || true
docker exec -d "$NAME" sh -c 'exec python3 lab/server.py >lab/server.log 2>&1'
for ((second = 0; second < 60; second++)); do
  if curl -sf http://127.0.0.1:8000/health >/dev/null; then echo 'Your engine is open at http://127.0.0.1:8000'; exit 0; fi
  sleep 1
done
docker exec "$NAME" cat lab/server.log >&2
exit 1
