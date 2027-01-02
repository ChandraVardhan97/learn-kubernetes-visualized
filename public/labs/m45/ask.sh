#!/usr/bin/env bash
# Ask each model server that says it is ready.
source "$(dirname "$0")/_common.sh"
leaders=$(k get pods -l lab=m45,part=leader -o 'jsonpath={range .items[?(@.status.containerStatuses[0].ready==true)]}{.metadata.name}{"\n"}{end}')
[ -n "$leaders" ] || { echo 'No model server is ready.'; exit 1; }
for leader in $leaders; do
  printf '%-14s ' "$leader"
  k exec "$leader" -- wget -qO- -T 10 http://127.0.0.1:8080/cgi-bin/ask
done
