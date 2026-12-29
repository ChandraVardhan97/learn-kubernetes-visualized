# Give an app only the rights it needs

Guided exercise

## Objective

Find the rule that gives an account its rights, test what it may and may not do, and look at the safety settings of its Pod.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Use the practice cluster, where you are the administrator. Only then can you test with the name of another account.

**Initial state**

There is an account m11-reader with a Role and a RoleBinding, and a Pod that uses the account.

**Expected results**

- The account may list Pods in kv-lab, but it may not read Secrets.
- The app runs as user 1000, and the Pod gets no token file.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the account, its rights and the Pod.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m11 --timeout=180s
   )
   ```

## Diagnose

1. Read the Role, the RoleBinding and the settings of the Pod.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get role m11-reader -o yaml
     kubectl --context kind-kv-lab -n kv-lab get rolebinding m11-reader -o yaml
     kubectl --context kind-kv-lab -n kv-lab get pod m11 -o yaml
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. The Role lists the rights, and the RoleBinding gives them to the account. Reading Secrets is not on the list, so it is forbidden. The user inside the container is another question. It has nothing to do with rights in the API.

</details>

## Verify

1. Ask the cluster what the account may do. Then look at the user in the container and at the token setting.

   ```bash
   (
     set -euo pipefail
     identity=system:serviceaccount:kv-lab:m11-reader
     test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i list pods --as="$identity")" = yes
     test "$(kubectl --context kind-kv-lab -n kv-lab auth can-i get secrets --as="$identity")" = no
     test "$(kubectl --context kind-kv-lab -n kv-lab exec m11 -- id -u)" = 1000
     test "$(kubectl --context kind-kv-lab -n kv-lab get pod m11 -o jsonpath='{.spec.automountServiceAccountToken}')" = false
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

- [RBAC authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
- [Security contexts](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/)
