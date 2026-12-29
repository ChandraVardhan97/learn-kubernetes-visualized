# Two problems at once

Troubleshooting challenge

## Objective

Find out which of two problems stops the visitors, and repair only that one.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Leave the Pod m12-crash as it is. Repair only the Service.

**Initial state**

Pod m12-crash keeps crashing. Deployment m12 is healthy, but requests to Service m12 fail.

**Expected results**

- You can say why m12-crash stops. The answer is in its logs.
- The page opens again, and m12-crash has not changed.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the crashing Pod and the web app.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m12 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m12-client --timeout=180s
   )
   ```

## Diagnose

1. Read the logs of the crashing Pod, and how its last try ended.

   ```bash
   (
     set -euo pipefail
     logs=
     for attempt in $(seq 1 45); do
       logs=$(kubectl --context kind-kv-lab -n kv-lab logs m12-crash 2>/dev/null) || true
       [[ "$logs" = *'fatal: missing required config'* ]] && break
       sleep 1
     done
     printf '%s\n' "$logs"
     [[ "$logs" = *'fatal: missing required config'* ]]
     kubectl --context kind-kv-lab -n kv-lab describe pod m12-crash
   )
   ```

2. Compare the labels of the web Pods with the selector of the Service. Then try to open the page.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m12 --show-labels
     kubectl --context kind-kv-lab -n kv-lab get service m12 -o yaml
     kubectl --context kind-kv-lab -n kv-lab get endpointslices -l kubernetes.io/service-name=m12 -o yaml
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m12-client -- sh -c 'if wget -qO- -T 2 http://m12 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_FAILED ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_FAILED
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Change the selector of the Service so that it fits the labels of the web Pods. The crashing Pod has nothing to do with it.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab patch service m12 --type merge -p '{"spec":{"selector":{"app":"m12"}}}'
   ```

</details>

## Verify

1. Open the page again, and check that the crashing Pod still exists.

   ```bash
   (
     set -euo pipefail
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m12-client -- sh -c 'if wget -qO- -T 2 http://m12 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_OK ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_OK
     kubectl --context kind-kv-lab -n kv-lab get pod m12-crash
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

- [Debug Pods](https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/)
- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
