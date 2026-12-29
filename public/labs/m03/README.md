# Update a ConfigMap without replacing it

Guided exercise

## Objective

Find an object by its label, change it, and see which of its details stay the same.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- You do not have to change your kubectl context. Every command names the practice cluster itself.

**Initial state**

ConfigMap m03 has the label lab=m03 and one message, hello. No Pods are needed.

**Expected results**

- The label finds the ConfigMap in the namespace kv-lab.
- The ConfigMap has a new annotation and a new resourceVersion. Its UID stays the same.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the ConfigMap.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
   ```

## Diagnose

1. Find the ConfigMap by its label. The first command shows your own current context, which may be another cluster.

   ```bash
   (
     set -euo pipefail
     kubectl config current-context
     kubectl --context kind-kv-lab -n kv-lab get configmaps -l lab=m03 -o yaml
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Write down the UID and the version, add an annotation, and read both again. Only compare versions for equal or not equal. The number itself has no meaning for you.

   ```bash
   (
     set -euo pipefail
     uid=$(kubectl --context kind-kv-lab -n kv-lab get cm m03 -o jsonpath='{.metadata.uid}')
     before=$(kubectl --context kind-kv-lab -n kv-lab get cm m03 -o jsonpath='{.metadata.resourceVersion}')
     value=$(python3 -c 'import uuid; print("metadata-" + uuid.uuid4().hex)')
     kubectl --context kind-kv-lab -n kv-lab annotate cm m03 "experiment=$value" --overwrite
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     test "$(kubectl --context kind-kv-lab -n kv-lab get cm m03 -o jsonpath='{.metadata.uid}')" = "$uid"
     test "$(kubectl --context kind-kv-lab -n kv-lab get cm m03 -o jsonpath='{.metadata.resourceVersion}')" != "$before"
     test "$(kubectl --context kind-kv-lab -n kv-lab get cm m03 -o jsonpath='{.metadata.annotations.experiment}')" = "$value"
   )
   ```

</details>

## Verify

1. Check that the message is unchanged and the annotation is there.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get cm m03 -o jsonpath='{.data.message}')" = hello
     test -n "$(kubectl --context kind-kv-lab -n kv-lab get cm m03 -o jsonpath='{.metadata.annotations.experiment}')"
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

- [Kubernetes API concepts](https://kubernetes.io/docs/reference/using-api/api-concepts/)
- [Labels and selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/)
