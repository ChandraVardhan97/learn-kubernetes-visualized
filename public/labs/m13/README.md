# Find out why the autoscaler does nothing

Guided exercise

## Objective

Create an app from a Kustomize folder, and find out what its autoscaler is missing.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- The practice cluster has no Metrics Server. Do not install one for this lab.

**Initial state**

The folder has an app with two copies and an autoscaler that looks at the CPU.

**Expected results**

- The YAML from Kustomize has two copies and a ConfigMap that Kustomize made.
- The autoscaler says ScalingActive=False with the reason FailedGetResourceMetric.

## Setup

1. Apply the folder and wait until the app runs.

   ```bash
   bash run.sh
   ```

## Diagnose

1. Read the YAML that Kustomize makes, the CPU requests of the app, and the messages of the autoscaler. The app does not use the ConfigMap.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab kustomize .
     kubectl --context kind-kv-lab -n kv-lab get deployment m13 -o yaml
     kubectl --context kind-kv-lab -n kv-lab describe hpa m13
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. The autoscaler divides the CPU use by the CPU request. The request is there, but nobody measures the use, because there is no Metrics Server. So it cannot decide, and the app keeps its two copies.

</details>

## Verify

1. Check the reason, and check that the app still runs.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab wait --for='jsonpath={.status.conditions[?(@.type=="ScalingActive")].reason}=FailedGetResourceMetric' hpa/m13 --timeout=90s
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m13 --timeout=90s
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

- [Kustomize](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/)
- [Horizontal Pod Autoscaling](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)
