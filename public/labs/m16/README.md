# Run a small operator and take a child away from it

Guided exercise

## Objective

Teach the cluster the word WebApp, and let a small program build and repair what belongs to it.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- The operator is a Python program that runs on your computer. Lab m20 uses the same new kind, so leave the CRD in the cluster.

**Initial state**

The cluster knows the kind WebApp, and WebApp m16 asks for one copy. The operator has not run yet, so nothing else is there.

**Expected results**

- The Deployment and the ConfigMap belong to the WebApp. More rounds do not build them again.
- A deleted ConfigMap comes back, and when you ask for two copies, two Pods are ready.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Install the CRD, wait until the cluster knows the new word, then create a WebApp.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f crd.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Established crd/webapps.labs.kv.example --timeout=60s
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
   )
   ```

## Diagnose

1. Read what the WebApp asks for, and look whether anything has been built yet.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get webapp m16 -o yaml
     kubectl --context kind-kv-lab -n kv-lab get deployment,configmap -l lab=m16
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Let the operator go round once. Then twice more. The Deployment must stay the same object, and its owner must be the WebApp.

   ```bash
   (
     set -euo pipefail
     python3 webapp-reconciler.py --once
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m16 --timeout=180s
     before=$(kubectl --context kind-kv-lab -n kv-lab get deployment m16 -o jsonpath='{.metadata.uid}:{.metadata.generation}')
     python3 webapp-reconciler.py --iterations 2 --interval 1
     test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m16 -o jsonpath='{.metadata.uid}:{.metadata.generation}')" = "$before"
     test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m16 -o jsonpath='{.metadata.ownerReferences[0].uid}')" = "$(kubectl --context kind-kv-lab -n kv-lab get webapp m16 -o jsonpath='{.metadata.uid}')"
   )
   ```

2. Delete the ConfigMap, and ask for two copies in the WebApp. One more round repairs the one and changes the other.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab delete configmap m16
     kubectl --context kind-kv-lab -n kv-lab patch webapp m16 --type merge -p '{"spec":{"replicas":2}}'
     python3 webapp-reconciler.py --once
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m16 --timeout=180s
   )
   ```

</details>

## Verify

1. Check that the ConfigMap is back with the right owner, and that two copies are ready.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get configmap m16 -o jsonpath='{.metadata.ownerReferences[0].uid}')" = "$(kubectl --context kind-kv-lab -n kv-lab get webapp m16 -o jsonpath='{.metadata.uid}')"
     test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m16 -o jsonpath='{.status.readyReplicas}')" = 2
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

- [Custom resources](https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/)
- [Owners and dependents](https://kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/)
