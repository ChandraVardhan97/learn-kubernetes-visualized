# Run your first app and break it

Guided exercise

## Objective

Put two copies of a web server on the cluster, open the page, delete a copy, and ask for more copies.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- No earlier lab is needed. The first download of the web server can take a minute.

**Initial state**

The cluster is running and there is no app called m23 yet.

**Expected results**

- Two Pods run, and each one can show the nginx page.
- After you delete one Pod, a new one with another name takes its place.
- At the end, four Pods are ready.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Ask for two copies of the web server and wait until both are ready.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m23 --timeout=180s
   )
   ```

## Diagnose

1. List the Pods. The NODE column shows which worker each one runs on.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get deployment m23
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m23 -o wide
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Go inside one of the Pods and ask the web server for its page.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab exec deployment/m23 -- wget -qO- -T 3 http://127.0.0.1:80
   ```

2. Delete one Pod, wait a moment and list the Pods again. Compare the names and ages with your first list.

   ```bash
   (
     set -euo pipefail
     old=$(kubectl --context kind-kv-lab -n kv-lab get pods -l app=m23 -o jsonpath='{.items[0].metadata.name}')
     kubectl --context kind-kv-lab -n kv-lab delete pod "$old" --wait=true
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m23 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m23
   )
   ```

3. Ask for four copies.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab scale deployment/m23 --replicas=4
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m23 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m23
   )
   ```

</details>

## Verify

1. Check that four Pods are ready and that the page still opens.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m23 -o jsonpath='{.status.readyReplicas}')" = 4
     kubectl --context kind-kv-lab -n kv-lab exec deployment/m23 -- wget -qO- -T 3 http://127.0.0.1:80 | grep -F 'Welcome to nginx!'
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

- [Create a Deployment](https://kubernetes.io/docs/tutorials/kubernetes-basics/deploy-app/deploy-intro/)
- [Scale an app](https://kubernetes.io/docs/tutorials/kubernetes-basics/scale/scale-intro/)
