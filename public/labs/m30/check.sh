#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m30}
failed=0
check() {
  if bash -c "$(cat)" >/dev/null 2>&1; then
    printf '  ok       %s\n' "$1"
  else
    printf '  not yet  %s\n           %s\n' "$1" "$2"
    failed=1
  fi
}
echo "Checking $lab ..."
case "$lab" in
  m30)
    check 'Exactly one Pod is in quarantine, and it is the right one' 'Run bash look.sh. Which program is started from a strange place? Give only this Pod the label quarantine=yes.' <<'CHECK'
pod=$(kubectl --context kind-kv-lab -n kv-lab get pods -l quarantine=yes -o name)
test "$(printf "%s\n" "$pod" | grep -c pod/)" = 1 && kubectl --context kind-kv-lab -n kv-lab exec "$pod" -- test -e /tmp/kworker
CHECK
    check 'No Deployment looks after it any more' 'Take the label app away from the Pod: kubectl label pod NAME app-' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get pods -l quarantine=yes -o name | wc -l | xargs)" = 1 && test -z "$(kubectl --context kind-kv-lab -n kv-lab get pods -l 'quarantine=yes,app' -o name)"
CHECK
    check 'Its network is closed in both directions' 'Apply quarantine.yaml. A policy with both types and no rules forbids everything.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get networkpolicy -l lab=m30 -o jsonpath='{.items[0].spec.podSelector.matchLabels.quarantine}{.items[0].spec.policyTypes}{.items[0].spec.ingress}{.items[0].spec.egress}')" = 'yes["Ingress","Egress"]'
CHECK
    check 'Each app has two healthy Pods' 'When a Pod loses its label, its Deployment starts another one. Give it a few seconds.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get deployments -l lab=m30 -o jsonpath='{.items[*].status.readyReplicas}')" = '2 2 2'
CHECK
    check 'The traces are saved' 'Write the processes of the Pod, with the files behind them, into evidence/processes.txt.' <<'CHECK'
grep -q kworker evidence/processes.txt
CHECK
    ;;
  *)
    echo 'Choose one of: m30' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
