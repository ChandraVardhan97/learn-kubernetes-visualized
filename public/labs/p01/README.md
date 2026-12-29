# Find out why healthy Pods refuse requests

Troubleshooting challenge

## Objective

Find out why a Service gives no answer, although its Pods are healthy.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in p01. Leave the Pods and the port 80 of the Service as they are.

**Initial state**

The Service has a ready Pod behind it, and requests to the Service still fail.

**Expected results**

- The Service answers at the same port as before.
- The Pods and the selector are unchanged.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Start the app, its Service and a client.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/p01 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/p01-client --timeout=180s
   )
   ```

## Diagnose

1. Look at the port in the EndpointSlice. Then ask the app from inside its own Pod, and through the Service.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=p01 --show-labels
     kubectl --context kind-kv-lab -n kv-lab get service p01 -o yaml
     kubectl --context kind-kv-lab -n kv-lab get endpointslices -l kubernetes.io/service-name=p01 -o yaml
     kubectl --context kind-kv-lab -n kv-lab exec deployment/p01 -- wget -qO- -T 2 http://127.0.0.1:80
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec p01-client -- sh -c 'if wget -qO- -T 2 http://p01 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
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

1. Guests still knock at port 80. Only the port behind it was wrong, so correct the targetPort.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab patch service p01 --type merge -p '{"spec":{"ports":[{"port":80,"targetPort":80}]}}'
   ```

</details>

## Verify

1. Check the Service, then send a request.

   ```bash
   (
     set -euo pipefail
     test "$(kubectl --context kind-kv-lab -n kv-lab get service p01 -o jsonpath='{.spec.selector.app}:{.spec.ports[0].targetPort}')" = p01:80
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec p01-client -- sh -c 'if wget -qO- -T 2 http://p01 >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_OK ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_OK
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

- [Service port definitions](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
