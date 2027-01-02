#!/usr/bin/env bash
# Waits until every wanted group is ready and has the newest version of the template.
source "$(dirname "$0")/_common.sh"
state='{.spec.replicas} {.status.readyReplicas} {.status.updatedReplicas} {.metadata.generation} {.status.observedGeneration}'
for attempt in $(seq 1 90); do
  read -r wanted ready updated now seen <<<"$(k get leaderworkerset m45-model -o jsonpath="$state")"
  if [ "$ready" = "$wanted" ] && [ "$updated" = "$wanted" ] && [ "$now" = "${seen:-$now}" ] && [ "$attempt" -gt 3 ]; then
    echo "$ready of $wanted groups are ready."
    exit 0
  fi
  sleep 2
done
echo 'The groups do not get ready. Run bash groups.sh.' >&2
exit 1
