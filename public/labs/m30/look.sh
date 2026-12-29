#!/usr/bin/env bash
# Shows which file is behind each process in the six Pods. A name is easy to fake, a path is not.
source "$(dirname "$0")/_common.sh"
for pod in $(k get pods -l lab=m30 -o name); do
  echo "== $pod"
  k exec "$pod" -- sh -c 'for p in /proc/[0-9]*; do exe=$(readlink "$p/exe") && echo "   ${p#/proc/}  $exe"; done; true'
done
