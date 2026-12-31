#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
k delete deployment,job -l lab=m43 --ignore-not-found --timeout=90s
k wait --for=delete pod -l lab=m43 --timeout=90s 2>/dev/null || true
k delete pvc,configmap -l lab=m43 --ignore-not-found --timeout=90s
