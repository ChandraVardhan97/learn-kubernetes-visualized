#!/usr/bin/env bash
# One line for each group: which of its parts have a GPU, and does it serve?
source "$(dirname "$0")/_common.sh"
k get pods -l lab=m45 -o json | python3 -c '
import json, sys
groups = {}
for pod in json.load(sys.stdin)["items"]:
    labels = pod["metadata"]["labels"]
    groups.setdefault(labels["leaderworkerset.sigs.k8s.io/group-index"], {})[labels["part"]] = pod
used = idle = 0
for index, parts in sorted(groups.items()):
    words = []
    for part in ("leader", "worker"):
        pod = parts.get(part)
        words.append(f"{part}: " + ("missing" if not pod else "has a GPU" if pod["spec"].get("nodeName") else "waits"))
    placed = sum("has a GPU" in word for word in words)
    status = (parts.get("leader") or {}).get("status", {}).get("containerStatuses") or [{}]
    ready = status[0].get("ready", False)
    used += placed
    idle += 0 if placed == 2 else placed
    print(f"group {index}   " + "   ".join(f"{word:<17}" for word in words) + ("   serves" if ready else ""))
print(f"\n{used} GPUs taken, {idle} of them by groups that cannot start")'
