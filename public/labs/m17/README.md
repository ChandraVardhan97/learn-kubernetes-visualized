# Killed: was it the node or the limit?

Guided exercise

## Objective

Find out from the Pod and the nodes why a container was stopped.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Leave the limit at 16 MiB. The container writes a small file into memory, so your computer is not in danger.

**Initial state**

The Pod m17-oom writes into a folder that is in memory, until it reaches its own limit.

**Expected results**

- The container ends with the reason OOMKilled.
- All nodes stay Ready.

## Setup

1. Start the Pod and wait until it has been stopped.

   ```bash
   bash run.sh
   ```

## Diagnose

1. Look at the state of the container, its limit, and the nodes.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab describe pod m17-oom
     kubectl --context kind-kv-lab get nodes
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. The reason OOMKilled says that this container reached its own limit. The nodes had enough memory all the time. If the node had been short of memory, you would see the reason Evicted and a new Pod.

</details>

## Verify

1. Check the reason once more, and that all nodes are Ready.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get pod m17-oom -o jsonpath='{.status.containerStatuses[0].state.terminated.reason}')" = OOMKilled
     kubectl --context kind-kv-lab wait --for=condition=Ready nodes --all --timeout=90s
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

- [Resource management](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [Node-pressure eviction](https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/)
