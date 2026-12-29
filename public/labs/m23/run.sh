#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
k apply -f resources.yaml
k rollout status deployment/m23 --timeout=180s
k get pods -l app=m23 -o wide
k exec deployment/m23 -- wget -qO- -T 3 http://127.0.0.1:80 | grep -F 'Welcome to nginx!'
old=$(k get pods -l app=m23 -o jsonpath='{.items[0].metadata.name}')
k delete pod "$old" --wait=true
k rollout status deployment/m23 --timeout=180s
! k get pods -l app=m23 -o name | grep -qx "pod/$old"
k scale deployment/m23 --replicas=4
k rollout status deployment/m23 --timeout=180s
[ "$(k get deployment m23 -o jsonpath='{.status.readyReplicas}')" = 4 ]
k get deployment,replicaset,pods -l lab=m23
