# Find out why a claim never gets storage

Troubleshooting challenge

## Objective

Find out why a claim gets no volume, and replace it with one that does.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in p03. Do not change any StorageClass. The claim is empty, so you may replace it.

**Initial state**

PVC p03 stays Pending, and the Pod that uses it waits for storage.

**Expected results**

- The new claim uses the class standard and is Bound.
- The Pod can write a file to the volume and read it again.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create a claim, and a Pod that uses it.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab apply -f claim.yaml -f consumer.yaml
   ```

## Diagnose

1. Which class does the claim ask for, and which ones exist? Read the events of the claim and of the Pod too.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab get storageclass
     kubectl --context kind-kv-lab -n kv-lab describe pvc p03
     kubectl --context kind-kv-lab -n kv-lab describe pod p03
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. You cannot change the class of a claim. So make sure that it has no volume yet, then delete it and create it again with the class standard.

   ```bash
   (
     set -euo pipefail
     if [ "$(kubectl --context kind-kv-lab -n kv-lab get pvc p03 -o jsonpath='{.status.phase}:{.spec.volumeName}')" != Pending: ]; then
       echo 'Refusing to replace a claim that is not Pending and unbound.' >&2
       false
     else
       kubectl --context kind-kv-lab -n kv-lab delete pvc p03 --wait=false &&
       kubectl --context kind-kv-lab -n kv-lab delete pod p03 --wait=true &&
       kubectl --context kind-kv-lab -n kv-lab wait --for=delete pvc/p03 --timeout=60s &&
       sed 's/storageClassName: p03-missing/storageClassName: standard/' claim.yaml | kubectl --context kind-kv-lab -n kv-lab apply -f - &&
       kubectl --context kind-kv-lab -n kv-lab apply -f consumer.yaml &&
       kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/p03 --timeout=180s &&
       kubectl --context kind-kv-lab -n kv-lab exec p03 -- sh -c 'echo storage-ready > /data/marker'
     fi
   )
   ```

</details>

## Verify

1. Wait for the Pod, look at the claim, and read the file back.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/p03 --timeout=180s
     test "$(kubectl --context kind-kv-lab -n kv-lab get pvc p03 -o jsonpath='{.spec.storageClassName}:{.status.phase}')" = standard:Bound
     test "$(kubectl --context kind-kv-lab -n kv-lab exec p03 -- cat /data/marker)" = storage-ready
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

- [StorageClasses](https://kubernetes.io/docs/concepts/storage/storage-classes/)
- [Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
