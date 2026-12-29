#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
k delete deployment,replicaset,pod,networkpolicy -l lab=m30 --ignore-not-found --timeout=90s
rm -rf evidence
