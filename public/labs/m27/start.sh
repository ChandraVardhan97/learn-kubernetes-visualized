#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# How much CPU can this worker give away? The answer is "8" or "7500m".
cpu=$(kubectl --context "$CONTEXT" get node kv-lab-worker -o jsonpath='{.status.allocatable.cpu}')
case "$cpu" in *m) cpu=${cpu%m} ;; *) cpu=$((cpu * 1000)) ;; esac
k create -f resources.yaml --dry-run=client -o yaml >/dev/null
k apply -f resources.yaml
k scale deployment/m27-shop --replicas=0
k set resources deployment/m27-report --requests="cpu=$((cpu * 70 / 100))m,memory=8Mi"
k set resources deployment/m27-shop --requests="cpu=$((cpu * 50 / 100))m,memory=8Mi"
k rollout status deployment/m27-report --timeout=180s
k scale deployment/m27-shop --replicas=1
for attempt in $(seq 1 30); do
  reason=$(k get pods -l app=m27-shop -o 'jsonpath={.items[0].status.conditions[?(@.type=="PodScheduled")].reason}')
  [ "$reason" = Unschedulable ] && break
  sleep 1
done
[ "$reason" = Unschedulable ]
echo 'The report runs. The shop is Pending, because the worker is full.'
