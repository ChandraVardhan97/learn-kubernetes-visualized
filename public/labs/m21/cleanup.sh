#!/usr/bin/env bash
source "$(dirname "$0")/_common.sh"
# The Pod goes first. The driver has to be there to take the GPU back.
k delete pod m21-model m21-client --ignore-not-found --timeout=90s
k delete statefulset,daemonset -l lab=m21 --ignore-not-found --timeout=90s
k delete pod,service,resourceclaimtemplate,serviceaccount -l lab=m21 --ignore-not-found --timeout=90s
c() { kubectl --context "$CONTEXT" "$@"; }
# The driver is gone, so nobody else would take its device lists away.
for slice in $(c get resourceslices -o 'jsonpath={range .items[?(@.spec.driver=="gpu.example.com")]}{.metadata.name}{"\n"}{end}'); do
  c delete resourceslice "$slice" --ignore-not-found
done
c delete deviceclass gpu.example.com --ignore-not-found
c delete clusterrolebinding,clusterrole kv-lab-m21-driver --ignore-not-found
