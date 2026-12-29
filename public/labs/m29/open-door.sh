#!/usr/bin/env bash
# Somebody changed two settings of a kubelet "just for a test" and forgot about them.
source "$(dirname "$0")/_common.sh"
node=kv-lab-worker2
k wait node/$node --for=condition=Ready --timeout=60s
docker exec $node sh -c '
  sed -i -e "/^  anonymous:/,/enabled:/s/enabled: false/enabled: true/" -e "s/^  mode: Webhook/  mode: AlwaysAllow/" /var/lib/kubelet/config.yaml
  systemctl restart kubelet
'
for attempt in $(seq 1 30); do
  [ "$(docker exec $node curl -sk -o /dev/null -w '%{http_code}' https://localhost:10250/pods || true)" = 200 ] && break
  sleep 1
done
k wait node/$node --for=condition=Ready --timeout=60s
echo 'One kubelet has an open door now. Find out which one.'
