#!/usr/bin/env bash
# Breaks one Pod per cause on the disposable lab cluster and prints its `kubectl describe pod` output.
# The "Why is my Pod stuck?" page and its tests read these from src/data/describe-samples.
set -euo pipefail
out=${1:?Usage: bash scripts/pod-samples.sh <output directory>}
mkdir -p "$out"
k() { kubectl --context kind-kv-lab -n kv-stuck "$@"; }
kubectl --context kind-kv-lab create namespace kv-stuck
k wait --for=create serviceaccount/default --timeout=60s
trap 'kubectl --context kind-kv-lab delete namespace kv-stuck --wait=false; kubectl --context kind-kv-lab taint node kv-lab-worker kv-lab-worker2 team=data:NoSchedule- >/dev/null' EXIT
pod() { # name, then the rest of the spec as JSON
  k apply -f - <<EOF
{"apiVersion":"v1","kind":"Pod","metadata":{"name":"$1"},"spec":$2}
EOF
}
web='"image":"nginx:1.28.0-alpine","name":"web"'
box='"image":"busybox:1.37.0","name":"web"'
pod cpu "{\"containers\":[{$web,\"resources\":{\"requests\":{\"cpu\":\"64\"}}}]}"
pod memory "{\"containers\":[{$web,\"resources\":{\"requests\":{\"memory\":\"900Gi\"}}}]}"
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
for name in cpu memory selector volume image crash oom readiness liveness config mount command healthy taint; do
  k describe pod "$name" > "$out/$name.txt"
done
