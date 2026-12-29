#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
k delete deployment/m31-web service/m31-web configmap/m31-menu role/m31-reader rolebinding/m31-reader serviceaccount/m31-bot --ignore-not-found
k apply -f pods.yaml
k wait --for=condition=Ready pod -l lab=m31 --timeout=180s
echo 'Ready. Start your timer: 15 minutes for five tasks.'
