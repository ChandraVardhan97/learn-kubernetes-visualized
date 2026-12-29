# Let the important app in first

Troubleshooting challenge

## Objective

A worker is full, and the shop has to wait. Tell Kubernetes that the shop is more important than the report.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Leave the CPU requests and the node as they are. Do not delete the report by hand.

**Initial state**

The report has booked 70% of the CPU of one worker. The shop wants 50% of the same worker, so it is Pending.

**Expected results**

- The shop runs on kv-lab-worker.
- The report had to leave, and its new Pod is Pending.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Start the report first, and then the shop.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Ask why the shop is waiting, and look at the priority of both Pods.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab describe pod -l app=m27-shop
     kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m27 -o custom-columns=NAME:.metadata.name,STATUS:.status.phase,PRIORITY:.spec.priority
     kubectl --context kind-kv-lab get priorityclass
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Create a PriorityClass with a high number and give it to the shop.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab apply -f priority.yaml
     kubectl --context kind-kv-lab -n kv-lab patch deployment m27-shop --type merge -p '{"spec":{"template":{"spec":{"priorityClassName":"kv-m27-shop"}}}}'
   )
   ```

</details>

## Verify

1. Wait for the shop, and look at the report and the event.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m27-shop --timeout=120s
     kubectl --context kind-kv-lab -n kv-lab get pods -l lab=m27 -o wide
     kubectl --context kind-kv-lab -n kv-lab get events --field-selector reason=Preempted
     test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m27-report -o jsonpath='{.status.readyReplicas}')" != 1
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove both apps and the PriorityClass.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Pod priority and preemption](https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/)
