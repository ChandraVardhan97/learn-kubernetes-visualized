# Find out why a Pod is waiting

Guided exercise

## Objective

Read why a Pod cannot get a node, and compare its wish with the labels of the nodes.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Do not change the labels of the nodes in this lab.

**Initial state**

There are two Pods. m07-allowed runs. m07-pending wants a node with a label that no node has.

**Expected results**

- m07-pending stays Pending, and the reason is Unschedulable.
- m07-allowed runs, and its group is Burstable.

## Setup

1. Create the two Pods.

   ```bash
   bash run.sh
   ```

## Diagnose

1. Ask why the Pod is waiting. Then compare the label it wants with the labels of the nodes.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab describe pod m07-pending
     kubectl --context kind-kv-lab -n kv-lab get pod m07-pending -o jsonpath='{.spec.nodeSelector}{"\n"}'
     kubectl --context kind-kv-lab get nodes --show-labels
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. A nodeSelector is a must. No node has this label, so the scheduler crosses out every node, and the Pod waits. The other Pod is in the group Burstable because it has a request that is smaller than its limit. Leave both Pods as they are.

</details>

## Verify

1. Check that one Pod waits and the other one runs.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get pod m07-pending -o 'jsonpath={.status.conditions[?(@.type=="PodScheduled")].reason}')" = Unschedulable
     test "$(kubectl --context kind-kv-lab -n kv-lab get pod m07-allowed -o jsonpath='{.status.qosClass}')" = Burstable
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m07-allowed --timeout=60s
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

- [Assigning Pods to nodes](https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/)
- [Pod QoS](https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/)
