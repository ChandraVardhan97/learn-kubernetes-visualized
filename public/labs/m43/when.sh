#!/usr/bin/env bash
# How long did the newest model Pod need until it was ready?
source "$(dirname "$0")/_common.sh"
k rollout status deployment/m43-model --timeout=900s >/dev/null
k get pods -l app=m43-model -o json | python3 -c '
import json, sys
from datetime import datetime
when = lambda text: datetime.fromisoformat(text.replace("Z", "+00:00"))
pods = [pod for pod in json.load(sys.stdin)["items"] if "deletionTimestamp" not in pod["metadata"]]
pod = max(pods, key=lambda pod: pod["metadata"]["creationTimestamp"])
ready = next(c for c in pod["status"]["conditions"] if c["type"] == "Ready")
seconds = (when(ready["lastTransitionTime"]) - when(pod["metadata"]["creationTimestamp"])).total_seconds()
name, node, restarts = pod["metadata"]["name"], pod["spec"]["nodeName"], pod["status"]["containerStatuses"][0]["restartCount"]
print(f"{name} on {node}: ready after {seconds:.0f} s, with {restarts} restarts")'
