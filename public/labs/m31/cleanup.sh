#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
k delete pod -l lab=m31 --ignore-not-found
k delete deployment/m31-web service/m31-web configmap/m31-menu role/m31-reader rolebinding/m31-reader serviceaccount/m31-bot --ignore-not-found
rm -f early.txt
