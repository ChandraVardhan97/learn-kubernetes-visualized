#!/usr/bin/env bash
# Breaks one Pod per cause on the disposable lab cluster and prints its `kubectl describe pod` output.
# The "Why is my Pod stuck?" page and its tests read these from src/data/describe-samples.
# The last samples break the nodes themselves, so throw the cluster away afterwards.
set -euo pipefail
out=${1:?Usage: bash scripts/pod-samples.sh <output directory>}
mkdir -p "$out"
k() { kubectl --context kind-kv-lab -n kv-stuck "$@"; }
kubectl --context kind-kv-lab create namespace kv-stuck
k wait --for=create serviceaccount/default --timeout=60s
trap 'kubectl --context kind-kv-lab delete namespace kv-stuck --wait=false >/dev/null' EXIT
pod() { # name, then the rest of the spec as JSON
  k apply -f - <<EOF
{"apiVersion":"v1","kind":"Pod","metadata":{"name":"$1"},"spec":$2}
EOF
}
web='"image":"nginx:1.28.0-alpine","name":"web"'
box='"image":"busybox:1.37.0","name":"web"'
pod cpu "{\"containers\":[{$web,\"resources\":{\"requests\":{\"cpu\":\"64\"}}}]}"
pod memory "{\"containers\":[{$web,\"resources\":{\"requests\":{\"memory\":\"900Gi\"}}}]}"
pod resource "{\"containers\":[{$web,\"resources\":{\"limits\":{\"nvidia.com/gpu\":\"1\"}}}]}"
pod selector "{\"nodeSelector\":{\"disk\":\"ssd\"},\"containers\":[{$web}]}"
pod volume "{\"volumes\":[{\"name\":\"data\",\"persistentVolumeClaim\":{\"claimName\":\"data\"}}],\"containers\":[{$web}]}"
k apply -f - <<'EOF'
{"apiVersion":"v1","kind":"PersistentVolumeClaim","metadata":{"name":"data"},"spec":{"storageClassName":"fast","accessModes":["ReadWriteOnce"],"resources":{"requests":{"storage":"1Gi"}}}}
EOF
pod image '{"containers":[{"name":"web","image":"nginx:1.28.0-alpin"}]}'
pod crash "{\"containers\":[{$box,\"command\":[\"sh\",\"-c\",\"echo fatal; exit 1\"]}]}"
pod oom "{\"containers\":[{$box,\"command\":[\"sh\",\"-c\",\"tail /dev/zero\"],\"resources\":{\"limits\":{\"memory\":\"32Mi\"}}}]}"
pod readiness "{\"containers\":[{$web,\"readinessProbe\":{\"httpGet\":{\"path\":\"/healthz\",\"port\":80},\"periodSeconds\":2}}]}"
pod liveness "{\"containers\":[{$web,\"livenessProbe\":{\"httpGet\":{\"path\":\"/healthz\",\"port\":80},\"periodSeconds\":2,\"failureThreshold\":2}}]}"
pod config "{\"containers\":[{$web,\"envFrom\":[{\"configMapRef\":{\"name\":\"app-config\"}}]}]}"
pod mount "{\"volumes\":[{\"name\":\"c\",\"configMap\":{\"name\":\"app-config\"}}],\"containers\":[{$web,\"volumeMounts\":[{\"name\":\"c\",\"mountPath\":\"/c\"}]}]}"
pod command "{\"containers\":[{$box,\"command\":[\"serve\"]}]}"
pod healthy "{\"containers\":[{$web}]}"
kubectl --context kind-kv-lab taint node kv-lab-worker kv-lab-worker2 team=data:NoSchedule
pod taint "{\"containers\":[{$web}]}"
sleep "${2:-75}"
for name in cpu memory resource selector volume image crash oom readiness liveness config mount command healthy taint; do
  k describe pod "$name" > "$out/$name.txt"
done
kubectl --context kind-kv-lab taint node kv-lab-worker kv-lab-worker2 team=data:NoSchedule-

save() { k describe pod "$1" > "$out/$1.txt"; }
wait_for() { # pod name, text its description must hold
  for _ in $(seq 1 90); do k describe pod "$1" | grep -qE -- "$2" && { save "$1"; return; }; sleep 2; done
  echo "No sample for $1: never saw $2" >&2; k describe pod "$1" >&2; missing="${missing:-} $1"
}
on() { printf '"nodeSelector":{"kubernetes.io/hostname":"%s"}' "$1"; }
forever='"command":["sh","-c","sleep 100000"]'
short='"terminationGracePeriodSeconds":1'
k delete pod --all --wait=false

# The Pod itself
pod init "{\"initContainers\":[{\"image\":\"busybox:1.37.0\",\"name\":\"wait-for-db\",\"command\":[\"sh\",\"-c\",\"until nslookup db; do sleep 2; done\"]}],\"containers\":[{$web}]}"
pod nonroot "{\"securityContext\":{\"runAsNonRoot\":true},\"containers\":[{$web}]}"
pod failed "{\"restartPolicy\":\"Never\",\"containers\":[{$box,\"command\":[\"sh\",\"-c\",\"echo fatal; exit 1\"]}]}"
pod deadline "{\"restartPolicy\":\"Never\",\"activeDeadlineSeconds\":5,$short,\"containers\":[{$box,$forever}]}"
pod finished "{\"restartPolicy\":\"Never\",\"containers\":[{$box,\"command\":[\"true\"]}]}"
pod pull-secret '{"imagePullSecrets":[{"name":"regcred"}],"containers":[{"name":"web","image":"ghcr.io/chandravardhan97/private-app:1.0"}]}'
pod gate "{\"readinessGates\":[{\"conditionType\":\"target-health.elbv2.k8s.aws/shop\"}],\"containers\":[{$web}]}"
pod startup "{\"containers\":[{$web,\"startupProbe\":{\"httpGet\":{\"path\":\"/started\",\"port\":80},\"periodSeconds\":2,\"failureThreshold\":500}}]}"
pod disk-limit "{$short,\"containers\":[{$box,\"command\":[\"sh\",\"-c\",\"dd if=/dev/zero of=/fill bs=1M count=80; sleep 100000\"],\"resources\":{\"limits\":{\"ephemeral-storage\":\"20Mi\"}}}]}"
pod pulling '{"containers":[{"name":"web","image":"tensorflow/tensorflow:2.19.0"}]}'
wait_for pulling 'Pulling image'
k delete pod pulling --wait=false
wait_for init 'Started'
wait_for nonroot 'runAsNonRoot'
wait_for failed 'Exit Code: +1'
wait_for deadline '^Reason: +DeadlineExceeded'
wait_for finished 'Succeeded'
wait_for pull-secret 'ErrImagePull|ImagePullBackOff'
wait_for gate 'ContainersReady +True'
wait_for startup 'Startup probe failed'
wait_for disk-limit '^Reason: +Evicted'

# Stuck on the way out
pod terminating "{$short,\"containers\":[{$web}]}"
k patch pod terminating --type=merge -p '{"metadata":{"finalizers":["example.com/hold"]}}'
pod stopping "{\"terminationGracePeriodSeconds\":600,\"containers\":[{$box,\"command\":[\"sh\",\"-c\",\"trap : TERM; while true; do sleep 1; done\"]}]}"
k wait --for=condition=Ready pod/terminating pod/stopping --timeout=120s
k delete pod terminating stopping --wait=false
sleep 45
save terminating; save stopping
k patch pod terminating --type=merge -p '{"metadata":{"finalizers":null}}'
k delete pod stopping --force

# No node will take it
label() { k label pod "$1" "$2" >/dev/null; }
anti='"affinity":{"podAntiAffinity":{"requiredDuringSchedulingIgnoredDuringExecution":[{"topologyKey":"kubernetes.io/hostname","labelSelector":{"matchLabels":{"app":"db"}}}]}}'
for node in kv-lab-worker kv-lab-worker2; do
  pod "db-$node" "{$(on $node),$short,\"containers\":[{$web,\"ports\":[{\"containerPort\":80,\"hostPort\":8080}]}]}"
  label "db-$node" app=db
done
k wait --for=condition=Ready pod/db-kv-lab-worker pod/db-kv-lab-worker2 --timeout=120s
pod spread "{$anti,\"containers\":[{$web}]}"
pod ports "{\"containers\":[{$web,\"ports\":[{\"containerPort\":80,\"hostPort\":8080}]}]}"
k apply -f - <<'EOF'
{"apiVersion":"v1","kind":"List","items":[
 {"apiVersion":"v1","kind":"PersistentVolume","metadata":{"name":"kv-zone"},"spec":{"capacity":{"storage":"1Gi"},"accessModes":["ReadWriteOnce"],"storageClassName":"","claimRef":{"namespace":"kv-stuck","name":"zone"},"local":{"path":"/tmp"},"nodeAffinity":{"required":{"nodeSelectorTerms":[{"matchExpressions":[{"key":"kubernetes.io/hostname","operator":"In","values":["kv-lab-worker2"]}]}]}}}},
 {"apiVersion":"v1","kind":"PersistentVolumeClaim","metadata":{"name":"zone"},"spec":{"storageClassName":"","volumeName":"kv-zone","accessModes":["ReadWriteOnce"],"resources":{"requests":{"storage":"1Gi"}}}},
 {"apiVersion":"storage.k8s.io/v1","kind":"CSIDriver","metadata":{"name":"disk.example.com"},"spec":{"attachRequired":true}},
 {"apiVersion":"v1","kind":"PersistentVolume","metadata":{"name":"kv-disk"},"spec":{"capacity":{"storage":"1Gi"},"accessModes":["ReadWriteOnce"],"storageClassName":"","claimRef":{"namespace":"kv-stuck","name":"disk"},"csi":{"driver":"disk.example.com","volumeHandle":"disk-1"}}},
 {"apiVersion":"v1","kind":"PersistentVolumeClaim","metadata":{"name":"disk"},"spec":{"storageClassName":"","volumeName":"kv-disk","accessModes":["ReadWriteOnce"],"resources":{"requests":{"storage":"1Gi"}}}}]}
EOF
k wait --for=jsonpath='{.status.phase}'=Bound pvc/zone pvc/disk --timeout=60s
claim() { printf '"volumes":[{"name":"data","persistentVolumeClaim":{"claimName":"%s"}}]' "$1"; }
pod zone "{$(on kv-lab-worker),$(claim zone),\"containers\":[{$web}]}"
for name in spread ports zone; do wait_for "$name" FailedScheduling; done

mounted='"volumeMounts":[{"name":"data","mountPath":"/data"}]'
# A disk that is still attached to another node. There is no real driver, so this says "attached" for it.
pod first "{$(on kv-lab-worker),$(claim disk),$short,\"containers\":[{$web,$mounted}]}"
for _ in $(seq 1 60); do
  attachment=$(kubectl --context kind-kv-lab get volumeattachments -o jsonpath='{.items[0].metadata.name}' 2>/dev/null) && [ -n "$attachment" ] && break; sleep 2
done
kubectl --context kind-kv-lab patch volumeattachment "$attachment" --subresource=status --type=merge -p '{"status":{"attached":true}}'
sleep 5
pod multi-attach "{$(on kv-lab-worker2),$(claim disk),\"containers\":[{$web,$mounted}]}"
sleep 45
wait_for multi-attach 'FailedAttachVolume'
k delete pod --all --force >/dev/null

kubectl --context kind-kv-lab cordon kv-lab-worker; kubectl --context kind-kv-lab cordon kv-lab-worker2
pod cordoned "{\"containers\":[{$web}]}"
wait_for cordoned FailedScheduling
kubectl --context kind-kv-lab uncordon kv-lab-worker; kubectl --context kind-kv-lab uncordon kv-lab-worker2

# From here on the nodes are changed.
docker exec kv-lab-worker mv /opt/cni/bin/ptp /opt/cni/bin/ptp.off
pod network "{$(on kv-lab-worker),\"containers\":[{$web}]}"
wait_for network FailedCreatePodSandBox
docker exec kv-lab-worker mv /opt/cni/bin/ptp.off /opt/cni/bin/ptp

docker exec kv-lab-worker sh -c 'cp /var/lib/kubelet/config.yaml /root/kubelet.yaml; sed -i "s/^evictionHard:/evictionHard:\n  memory.available: \"99.9%\"/" /var/lib/kubelet/config.yaml; systemctl restart kubelet'
kubectl --context kind-kv-lab wait --for=condition=MemoryPressure node/kv-lab-worker --timeout=120s
# A Pod that tolerates the shortage and has a memory request is still let in. It uses more than it asked for, so it goes first.
pod evicted "{$(on kv-lab-worker),$short,\"tolerations\":[{\"key\":\"node.kubernetes.io/memory-pressure\",\"operator\":\"Exists\"}],\"containers\":[{$web,\"resources\":{\"requests\":{\"memory\":\"1Mi\"}}}]}"
wait_for evicted 'Evicted.*low on resource'
docker exec kv-lab-worker sh -c 'cp /root/kubelet.yaml /var/lib/kubelet/config.yaml; echo "maxPods: 1" >> /var/lib/kubelet/config.yaml; systemctl restart kubelet'
kubectl --context kind-kv-lab wait --for=jsonpath='{.status.allocatable.pods}'=1 node/kv-lab-worker --timeout=120s
for _ in $(seq 1 60); do kubectl --context kind-kv-lab get node kv-lab-worker -o jsonpath='{.spec.taints}' | grep -q pressure || break; sleep 6; done
pod pod-limit "{$(on kv-lab-worker),\"containers\":[{$web}]}"
wait_for pod-limit FailedScheduling

pod node-down "{$(on kv-lab-worker2),\"containers\":[{$web}]}"
pod node-gone "{$(on kv-lab-worker2),\"containers\":[{$web}]}"
k wait --for=condition=Ready pod/node-down pod/node-gone --timeout=120s
docker exec kv-lab-worker2 systemctl stop kubelet
wait_for node-down NodeNotReady
k delete pod node-gone --wait=false
sleep 40
save node-gone

kubectl --context kind-kv-lab delete node --all
pod no-nodes "{\"containers\":[{$web}]}"
wait_for no-nodes FailedScheduling
[ -z "${missing:-}" ] || { echo "Missing samples:$missing" >&2; exit 1; }
