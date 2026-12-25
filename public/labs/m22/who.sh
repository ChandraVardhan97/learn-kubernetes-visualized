#!/usr/bin/env bash
# Counts the answers in the audit log per caller, for the Secret m22-payroll.
source "$(dirname "$0")/_common.sh"
since=${1:-1970}
docker exec kv-lab-control-plane jq -r --arg since "$since" '
  select(.objectRef.name == "m22-payroll" and .verb == "get" and .requestReceivedTimestamp > $since)
  | [.user.username, (.responseStatus.code | tostring)] | join(" ")' /var/log/kubernetes/audit/audit.log |
  sort | uniq -c | awk '{printf "%3d reads, answer %s, by %s\n", $1, $3, $2}'
