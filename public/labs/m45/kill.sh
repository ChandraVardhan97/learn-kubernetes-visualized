#!/usr/bin/env bash
# Takes the worker away from the first group that serves, as a broken machine would.
source "$(dirname "$0")/_common.sh"
leader=$(k get pods -l lab=m45,part=leader -o 'jsonpath={range .items[?(@.status.containerStatuses[0].ready==true)]}{.metadata.name}{"\n"}{end}')
leader=${leader%%$'\n'*}
[ -n "$leader" ] || { echo 'No model server is ready.'; exit 1; }
echo "Before: $leader has the number $(k get pod "$leader" -o jsonpath='{.metadata.uid}' | cut -c1-8)"
k delete pod "$leader-1"
sleep 5
k wait --for=create "pod/$leader" "pod/$leader-1" --timeout=60s >/dev/null
k wait --for=condition=Ready "pod/$leader" "pod/$leader-1" --timeout=120s >/dev/null
echo "After:  $leader has the number $(k get pod "$leader" -o jsonpath='{.metadata.uid}' | cut -c1-8)"
