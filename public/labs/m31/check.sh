#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=${1:-m31}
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
  m31)
    check 'Task 1: three copies are ready' 'Check the name, the image and the number of copies. Give the Pods a moment to start.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m31-web -o jsonpath='{.status.readyReplicas}/{.spec.template.spec.containers[0].image}')" = 3/nginx:1.28.0-alpine
CHECK
    check 'Task 2: the Service finds the Pods' 'Use kubectl expose. Then compare the selector of the Service with the labels of the Pods.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get service m31-web -o jsonpath='{.spec.ports[0].port}')" = 80 || exit 1
# The list of addresses can fill up a moment after the Pods are ready, so look for up to 10 seconds.
for try in 1 2 3 4 5 6 7 8 9 10; do
  test "$(kubectl --context kind-kv-lab -n kv-lab get endpointslices -l kubernetes.io/service-name=m31-web -o jsonpath='{.items[*].endpoints[*].addresses[0]}' | wc -w)" -eq 3 && exit 0
  sleep 1
done
exit 1
CHECK
    check 'Task 3: the menu is right' 'Use kubectl create configmap with --from-literal.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab get configmap m31-menu -o jsonpath='{.data.soup}')" = lentil
CHECK
    check 'Task 4: the bot may list Pods, but not delete them' 'You need three things: a ServiceAccount, a Role with get and list, and a RoleBinding that connects them.' <<'CHECK'
test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i list pods --as=system:serviceaccount:kv-lab:m31-bot)" = yes && test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i get pods --as=system:serviceaccount:kv-lab:m31-bot)" = yes && ! kubectl --context kind-kv-lab -n kv-lab auth can-i delete pods --as=system:serviceaccount:kv-lab:m31-bot
CHECK
    check 'Task 5: early.txt has the two names' 'Use the label shift=early and write only the names into early.txt, in this folder.' <<'CHECK'
test "$(sort early.txt | xargs)" = 'm31-asha m31-chitra'
CHECK
    ;;
  *)
    echo 'Choose one of: m31' >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "https://learn-k8s.chandubodduluri.com/labs/$lab/#checked"
