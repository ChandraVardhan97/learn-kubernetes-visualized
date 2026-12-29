# Get a waiting Pod onto its reserved worker

Troubleshooting challenge

## Objective

Find out why the scheduler turns a Pod away, and give this one Pod permission to use a reserved worker.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in p02. The worker kv-lab-worker is reserved with a taint. Leave the taint where it is.

**Initial state**

kv-lab-worker has the taint labs.kv.example/p02=reserved:NoSchedule. Pod p02 wants to run exactly there, and stays Pending.

**Expected results**

- The same Pod runs on kv-lab-worker, and it tolerates only this one taint.
- After cleaning up, the worker is open to everybody again.

## Setup

1. Reserve the worker, and start a Pod that has to wait.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Read the FailedScheduling event of the Pod, and compare it with the taint of the worker.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab describe pod p02
     kubectl --context kind-kv-lab describe node kv-lab-worker
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Add a toleration for this taint. It only allows the Pod to go there. The nodeSelector, which sends it there, stays.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab patch pod p02 --type json -p '[{"op":"add","path":"/spec/tolerations/-","value":{"key":"labs.kv.example/p02","operator":"Equal","value":"reserved","effect":"NoSchedule"}}]'
   ```

</details>

## Verify

1. Wait until the Pod is ready, and look at its node.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/p02 --timeout=180s
     test "$(kubectl --context kind-kv-lab -n kv-lab get pod p02 -o jsonpath='{.spec.nodeName}')" = kv-lab-worker
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the Pod and the taint.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Taints and Tolerations](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/)
