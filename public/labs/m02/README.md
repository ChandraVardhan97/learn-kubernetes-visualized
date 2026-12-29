# Watch a ReplicaSet replace a deleted Pod

Guided exercise

## Objective

Find out who looks after a Pod, delete it, and see that a new one with a new identity takes its place.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- The cluster has room for two small nginx Pods.

**Initial state**

The first step creates Deployment m02 with two copies and waits until both are ready.

**Expected results**

- The Pods belong to a ReplicaSet.
- After you delete one Pod, its UID is gone for good, and two Pods are ready again.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the Deployment and wait until its Pods are ready.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m02 --timeout=180s
   )
   ```

## Diagnose

1. Ask each Pod who its owner is. The answer is a ReplicaSet, and that one belongs to the Deployment.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get deployment m02
     kubectl --context kind-kv-lab -n kv-lab get replicasets -l app=m02
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m02 -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.metadata.ownerReferences[0].kind}{"/"}{.metadata.ownerReferences[0].name}{"\n"}{end}'
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Write down the UID of one Pod, delete the Pod, and wait for the new one. The Deployment still asks for two.

   ```bash
   (
     set -euo pipefail
     old=$(kubectl --context kind-kv-lab -n kv-lab get pods -l app=m02 -o jsonpath='{.items[0].metadata.name}')
     old_uid=$(kubectl --context kind-kv-lab -n kv-lab get pod "$old" -o jsonpath='{.metadata.uid}')
     kubectl --context kind-kv-lab -n kv-lab delete pod "$old" --wait=true
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m02 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod -l app=m02 --timeout=180s
     uids=$(kubectl --context kind-kv-lab -n kv-lab get pods -l app=m02 -o jsonpath='{.items[*].metadata.uid}')
     case " $uids " in *" $old_uid "*) echo 'Old Pod UID still present' >&2; false;; esac
   )
   ```

</details>

## Verify

1. Check that two Pods are ready, and compare their names with your first list.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m02 -o jsonpath='{.status.readyReplicas}')" = 2
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m02 -o wide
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

- [Deployment controllers](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [ReplicaSets](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/)
