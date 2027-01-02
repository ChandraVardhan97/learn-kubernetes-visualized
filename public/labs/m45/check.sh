#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m45}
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
  m45)
    check 'The groups go through the queue' 'Delete the LeaderWorkerSet and create it again with the label kueue.x-k8s.io/queue-name=models.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get leaderworkerset m45-model -o jsonpath='{.metadata.labels.kueue\.x-k8s\.io/queue-name}')" = models
CHECK
    check 'A lost part restarts its whole group' 'Patch restartPolicy in spec.leaderWorkerTemplate.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get leaderworkerset m45-model -o jsonpath='{.spec.leaderWorkerTemplate.restartPolicy}')" = RecreateGroupOnPodRestart
CHECK
    check 'No GPU is held by a group that cannot start' 'Run bash groups.sh. Are two groups complete?' <<'CHECK'
bash groups.sh | grep -q '^4 GPUs taken, 0 of them'
CHECK
    check 'Both servers answer' 'Run bash ask.sh. If a server does not answer, one of its parts is new and the other is not.' <<'CHECK'
test "$(bash ask.sh | grep -c Delhi)" -eq 2
CHECK
    ;;
  *)
    echo 'Choose one of: m45' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
