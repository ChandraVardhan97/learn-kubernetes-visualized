# Who is in charge, and why twice is fine

Guided exercise

## Objective

Read the sheets that the control plane signs, and see that applying the same file twice changes nothing.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Nothing special. The Leases of the control plane are in the namespace kube-system.

**Initial state**

There are a ConfigMap m15 and a Lease that somebody wrote by hand. No program signs this Lease again.

**Expected results**

- The Lease m15 names manual-demo as its holder.
- After more applies, the ConfigMap has the same UID and the same data.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the Lease and the ConfigMap.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
   ```

## Diagnose

1. Compare your Lease with those of the control plane, and look at the ConfigMap.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get lease m15 -o yaml
     kubectl --context kind-kv-lab -n kube-system get leases
     kubectl --context kind-kv-lab -n kv-lab get configmap m15 -o yaml
   )
   ```

2. Watch the ConfigMap for a few seconds. First you see how it is now. Nothing changes, so the watch ends with a timeout.

   ```bash
   (
     set -euo pipefail
     status=0
     watch=$(kubectl --context kind-kv-lab -n kv-lab get configmap m15 --watch --request-timeout=6s -o name 2>&1) || status=$?
     printf '%s\n' "$watch"
     printf '%s\n' "$watch" | grep -Fx configmap/m15
     if [ "$status" -ne 0 ]; then
       printf '%s\n' "$watch" | grep -Ei 'timeout|timed out|context deadline'
     fi
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Remember the UID and the data, apply the file twice more, and compare. This is how a controller can go round again and again without doing harm.

   ```bash
   (
     set -euo pipefail
     before=$(kubectl --context kind-kv-lab -n kv-lab get configmap m15 -o jsonpath='{.metadata.uid}{.data}')
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     test "$(kubectl --context kind-kv-lab -n kv-lab get configmap m15 -o jsonpath='{.metadata.uid}{.data}')" = "$before"
   )
   ```

</details>

## Verify

1. Check who holds the Lease, and look at the ConfigMap once more.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get lease m15 -o jsonpath='{.spec.holderIdentity}')" = manual-demo
     kubectl --context kind-kv-lab -n kv-lab get configmap m15 -o yaml
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Leases](https://kubernetes.io/docs/concepts/architecture/leases/)
- [Kubernetes API watches](https://kubernetes.io/docs/reference/using-api/api-concepts/)
