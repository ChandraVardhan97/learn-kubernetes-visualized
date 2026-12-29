# Two people, one field, and an object that will not go

Guided exercise

## Objective

See how the API server protects a field from a second writer, and how a finalizer holds back a deletion.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Only remove the finalizer of this ConfigMap by hand. Nothing outside the cluster belongs to it, so here it is safe.

**Initial state**

The field manager kv-gitops has written the data of ConfigMap m14. A second file wants another value for the same field.

**Expected results**

- The apply of kv-human is refused with a conflict.
- With the finalizer, the object only gets a date when you delete it. Without the finalizer, it disappears.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Let kv-gitops write the ConfigMap first.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab apply --server-side --field-manager=kv-gitops -f resources.yaml
   ```

## Diagnose

1. Look at who owns the field. Then let kv-human try to change it. This should be refused.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get configmap m14 -o yaml --show-managed-fields
     if result=$(kubectl --context kind-kv-lab -n kv-lab apply --server-side --field-manager=kv-human -f conflict.yaml 2>&1); then
       echo 'Expected an SSA field conflict' >&2; exit 1
     fi
     printf '%s\n' "$result" | grep -i conflict
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. The conflict asks who should decide. Here kv-gitops keeps its value, so there is nothing to change. Now comes the second part, about deleting.

2. Add a finalizer, delete the object, and look at the date in it. Nobody will ever cross out this entry, so the last command does it by hand.

   ```bash
   (
     set -euo pipefail
     test -z "$(kubectl --context kind-kv-lab -n kv-lab get configmap m14 -o jsonpath='{.metadata.finalizers[*]}')"
     kubectl --context kind-kv-lab -n kv-lab patch configmap m14 --type merge -p '{"metadata":{"finalizers":["labs.kv.example/hold"]}}'
     kubectl --context kind-kv-lab -n kv-lab delete configmap m14 --wait=false
     test -n "$(kubectl --context kind-kv-lab -n kv-lab get configmap m14 -o jsonpath='{.metadata.deletionTimestamp}')"
     kubectl --context kind-kv-lab -n kv-lab get configmap m14 -o yaml
     bash release-hold.sh
   )
   ```

</details>

## Verify

1. Check that the ConfigMap has gone.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab wait --for=delete configmap/m14 --timeout=30s
   ```

## Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/)
- [Finalizers](https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/)
