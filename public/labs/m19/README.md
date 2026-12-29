# The file says one thing, the cluster another

Troubleshooting challenge

## Objective

Find out what somebody changed by hand, and bring the cluster back to what is written in the file.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m19. You play the GitOps tool yourself, under the name kv-gitops.

**Initial state**

The file says release: git-declared. Somebody changed it in the cluster to manual-drift.

**Expected results**

- You can say what was changed, and by whom.
- The value is git-declared again, and the field belongs to kv-gitops.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Apply the file, then let somebody change the value by hand.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply --server-side --field-manager=kv-gitops -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab patch configmap m19 --type merge -p '{"data":{"release":"manual-drift"}}'
   )
   ```

## Diagnose

1. Look at the field managers, and compare the file with the cluster. kubectl diff ends with code 1 if there is a difference.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get configmap m19 -o yaml --show-managed-fields
     status=0
     kubectl --context kind-kv-lab -n kv-lab diff -f resources.yaml || status=$?
     test "$status" -eq 1
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Here the file decides. So apply it as kv-gitops, and take the field over. A GitOps tool does the same, every few minutes.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab apply --server-side --field-manager=kv-gitops --force-conflicts -f resources.yaml
   ```

</details>

## Verify

1. Check the value and its owner.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get configmap m19 -o jsonpath='{.data.release}')" = git-declared
     kubectl --context kind-kv-lab -n kv-lab get configmap m19 -o yaml --show-managed-fields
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

- [Server-Side Apply and conflicts](https://kubernetes.io/docs/reference/using-api/server-side-apply/)
