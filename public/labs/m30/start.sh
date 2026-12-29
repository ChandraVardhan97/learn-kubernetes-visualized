#!/usr/bin/env bash
# Starts three apps. Then somebody hides a program in one of the six Pods.
source "$(dirname "$0")/_common.sh"
k apply -f apps.yaml
for app in m30-menu m30-orders m30-stock; do k rollout status "deployment/$app" --timeout=180s; done
apps=(m30-menu m30-orders m30-stock)
app=${apps[$((RANDOM % 3))]}
pod=$(k get pods -l app="$app" -o jsonpath='{.items[0].metadata.name}')
k exec "$pod" -- sh -c 'cp /bin/busybox /tmp/kworker && cd /tmp && ln -sf kworker sleep && (./sleep 100000 >/dev/null 2>&1 &)'
echo 'Six Pods are Running, and all of them look healthy. One of them is not.'
