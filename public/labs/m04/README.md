# Follow the start order and share a file

Guided exercise

## Objective

See that the init container finishes first, then read the same file from two other containers.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- The password in the Secret is only practice data.

**Initial state**

Pod m04 uses a ConfigMap and a Secret. Its init container writes a file. After that, the containers app and companion start.

**Expected results**

- The init container is finished before the app starts.
- The app prints prepared and the greeting. The companion can read the same file.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the Pod and its settings, and wait until it is ready.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m04 --timeout=180s
   )
   ```

## Diagnose

1. Check how the init container ended, then read the logs of all three containers, one by one.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pod m04 -o jsonpath='{.status.initContainerStatuses[0].state.terminated.reason}{"\n"}'
     kubectl --context kind-kv-lab -n kv-lab logs m04 -c prepare
     kubectl --context kind-kv-lab -n kv-lab logs m04 -c app
     kubectl --context kind-kv-lab -n kv-lab logs m04 -c companion --tail=2
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Read the same file from both containers. Both have the same shared folder, an emptyDir that belongs to the Pod.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab exec m04 -c app -- cat /work/ready
     kubectl --context kind-kv-lab -n kv-lab exec m04 -c companion -- cat /work/ready
   )
   ```

</details>

## Verify

1. Check that the init container ended with code 0 and that both containers read the same text.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get pod m04 -o jsonpath='{.status.initContainerStatuses[0].state.terminated.exitCode}')" = 0
     app=$(kubectl --context kind-kv-lab -n kv-lab exec m04 -c app -- cat /work/ready)
     companion=$(kubectl --context kind-kv-lab -n kv-lab exec m04 -c companion -- cat /work/ready)
     test "$app" = prepared
     test "$companion" = "$app"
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

- [Init containers](https://kubernetes.io/docs/concepts/workloads/pods/init-containers/)
- [Volumes and emptyDir](https://kubernetes.io/docs/concepts/storage/volumes/)
