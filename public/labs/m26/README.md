# Rescue the data of a deleted claim

Troubleshooting challenge

## Objective

Somebody has deleted a claim. The disk is still there. Bring the orders back.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Do not delete the volume. It has the label lab=m26.

**Initial state**

The claim m26 was deleted. Its volume has the rule Retain, so it is Released, and the file orders.txt is still on it.

**Expected results**

- A new claim m26 is Bound to the old volume.
- A new Pod can read "order 1: mango curry".

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Save an order, and then delete the claim.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Look at the volume. Who is its owner, and what is its state?

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pvc -l lab=m26
     kubectl --context kind-kv-lab get pv -l lab=m26
     kubectl --context kind-kv-lab get pv -l lab=m26 -o jsonpath='{.items[0].spec.claimRef}{"\n"}'
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Remove the note about the old owner. The volume becomes Available.

   ```bash
   (
     set -euo pipefail
     volume=$(kubectl --context kind-kv-lab get pv -l lab=m26 -o jsonpath='{.items[0].metadata.name}')
     kubectl --context kind-kv-lab patch pv "$volume" --type merge -p '{"spec":{"claimRef":null}}'
     kubectl --context kind-kv-lab wait --for=jsonpath='{.status.phase}'=Available "pv/$volume" --timeout=60s
   )
   ```

2. Create a claim that asks for exactly this volume, and a Pod that uses it.

   ```bash
   (
     set -euo pipefail
     volume=$(kubectl --context kind-kv-lab get pv -l lab=m26 -o jsonpath='{.items[0].metadata.name}')
     sed "s/VOLUME_NAME/$volume/" new-claim.yaml | kubectl --context kind-kv-lab -n kv-lab apply -f -
     kubectl --context kind-kv-lab -n kv-lab apply -f reader.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m26 --timeout=180s
   )
   ```

</details>

## Verify

1. Read the order.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pvc m26
     kubectl --context kind-kv-lab -n kv-lab exec m26 -- cat /data/orders.txt
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the Pod, the claim and the volume.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Persistent volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [Change the reclaim policy of a PersistentVolume](https://kubernetes.io/docs/tasks/administer-cluster/change-pv-reclaim-policy/)
