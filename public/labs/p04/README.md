# Grant a ServiceAccount one cross-namespace read

Troubleshooting challenge

## Objective

Let an app read one single ConfigMap in another namespace, and nothing else.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in p04. The second namespace is called kv-lab-p04-target. Give the app no more rights than it needs.

**Initial state**

The ServiceAccount p04-reader may read ConfigMaps in its own namespace, kv-lab. The one that it needs is in another namespace, where nobody knows it.

**Expected results**

- The account can read the ConfigMap p04-status in the other namespace.
- It cannot change it there, and it can read no other ConfigMap and no Secret.

## Setup

1. Create the account, its rights at home, and the second namespace.

   ```bash
   bash start.sh
   ```

## Diagnose

1. Ask the same question in both namespaces.

   ```bash
   (
     set -euo pipefail
     identity=system:serviceaccount:kv-lab:p04-reader
     test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i get configmaps --as="$identity")" = yes
     test "$(kubectl --context kind-kv-lab -n kv-lab-p04-target auth can-i get configmaps/p04-status --as="$identity")" = no
     kubectl --context kind-kv-lab -n kv-lab get rolebinding p04-reader -o yaml
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Create a Role in the other namespace that allows get for this one ConfigMap. Then bind it to the account in kv-lab.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab-p04-target create role p04-status-reader --verb=get --resource=configmaps --resource-name=p04-status
     kubectl --context kind-kv-lab -n kv-lab-p04-target create rolebinding p04-status-reader --role=p04-status-reader --serviceaccount=kv-lab:p04-reader
   )
   ```

</details>

## Verify

1. Read the ConfigMap as this account, then try what should still be forbidden.

   ```bash
   (
     set -euo pipefail
     identity=system:serviceaccount:kv-lab:p04-reader
     test "$(kubectl --context kind-kv-lab -n kv-lab-p04-target get cm p04-status --as="$identity" -o jsonpath='{.data.environment}')" = teaching
     test "$(kubectl --context kind-kv-lab -n kv-lab-p04-target auth can-i get configmaps/another --as="$identity")" = no
     test "$(kubectl --context kind-kv-lab -n kv-lab-p04-target auth can-i update configmaps/p04-status --as="$identity")" = no
     test "$(kubectl --context kind-kv-lab -n kv-lab-p04-target auth can-i get secrets --as="$identity")" = no
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh
```

## Clean up

1. Remove the account, its rights and the second namespace.

   ```bash
   bash cleanup.sh
   ```

## Official references

- [RBAC RoleBindings and resource names](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
