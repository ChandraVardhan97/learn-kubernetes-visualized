# Keep a file when its Pod is gone

Guided exercise

## Objective

Write a file to a disk, replace the Pod, and check that the file is still there.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Use the StorageClass of the practice cluster. Its disks are folders on a node.

**Initial state**

There is a claim called m09 and a Pod that uses it.

**Expected results**

- The claim is Bound.
- A new Pod reads the old file /data/proof.txt from the same volume.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the claim and the Pod.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m09 --timeout=180s
   )
   ```

## Diagnose

1. Look at the claim, the StorageClass, the volume behind it and the folder in the Pod.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pvc m09
     kubectl --context kind-kv-lab get storageclass
     volume=$(kubectl --context kind-kv-lab -n kv-lab get pvc m09 -o jsonpath='{.spec.volumeName}')
     kubectl --context kind-kv-lab get pv "$volume"
     kubectl --context kind-kv-lab -n kv-lab describe pod m09
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Write a file. Delete the Pod and create it again. The new Pod has another UID, but it uses the same volume.

   ```bash
   (
     set -euo pipefail
     old=$(kubectl --context kind-kv-lab -n kv-lab get pod m09 -o jsonpath='{.metadata.uid}')
     volume=$(kubectl --context kind-kv-lab -n kv-lab get pvc m09 -o jsonpath='{.spec.volumeName}')
     kubectl --context kind-kv-lab -n kv-lab exec m09 -- sh -c 'echo survives-pod-replacement > /data/proof.txt'
     kubectl --context kind-kv-lab -n kv-lab delete pod m09 --wait=true
     kubectl --context kind-kv-lab -n kv-lab apply -f consumer.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m09 --timeout=180s
     test "$(kubectl --context kind-kv-lab -n kv-lab get pod m09 -o jsonpath='{.metadata.uid}')" != "$old"
     test "$(kubectl --context kind-kv-lab -n kv-lab get pvc m09 -o jsonpath='{.spec.volumeName}')" = "$volume"
   )
   ```

</details>

## Verify

1. Read the file from the new Pod.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get pvc m09 -o jsonpath='{.status.phase}')" = Bound
     test "$(kubectl --context kind-kv-lab -n kv-lab exec m09 -- cat /data/proof.txt)" = survives-pod-replacement
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the Pod and the claim. The rule of this StorageClass is Delete, so the file is deleted too.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [StorageClasses](https://kubernetes.io/docs/concepts/storage/storage-classes/)
