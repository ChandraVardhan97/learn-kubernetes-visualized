# Compare four ways to run Pods

Guided exercise

## Objective

Start a StatefulSet, a DaemonSet, a Job and a CronJob, and see what each one promises.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Use the practice cluster with its three nodes. Do not start the CronJob.

**Initial state**

The lab creates one of each kind, and a disruption budget. The CronJob is switched off.

**Expected results**

- The StatefulSet has a Pod called m10-0. The DaemonSet has one Pod on every node that it may use.
- The Job is complete. The CronJob is suspended and starts nothing.

## Setup

1. Create them all and wait until they are ready.

   ```bash
   bash run.sh
   ```

## Diagnose

1. Look at the name m10-0, at the nodes of the agents, at the log of the Job and at the CronJob.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pod m10-0 -o wide
     kubectl --context kind-kv-lab -n kv-lab get daemonset m10-agent
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m10-agent -o wide
     kubectl --context kind-kv-lab -n kv-lab logs job/m10-job
     kubectl --context kind-kv-lab -n kv-lab get cronjob m10-schedule
     kubectl --context kind-kv-lab -n kv-lab describe pdb m10
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. A StatefulSet gives each Pod a fixed name. A DaemonSet counts nodes, not copies. A Job is done when its Pod has finished. A CronJob makes a new Job at each planned time, if it is not suspended. The disruption budget says how many Pods must stay when somebody empties a node.

</details>

## Verify

1. Check all four.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m10-0 --timeout=90s
     kubectl --context kind-kv-lab -n kv-lab rollout status daemonset/m10-agent --timeout=90s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Complete job/m10-job --timeout=90s
     test "$(kubectl --context kind-kv-lab -n kv-lab get cronjob m10-schedule -o jsonpath='{.spec.suspend}')" = true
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

- [Workload management](https://kubernetes.io/docs/concepts/workloads/controllers/)
- [Disruptions](https://kubernetes.io/docs/concepts/workloads/pods/disruptions/)
