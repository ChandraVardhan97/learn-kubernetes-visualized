# Stop visitors without a restart

Guided exercise

## Objective

Make one Pod unready and see that it gets no more visitors but is not restarted. Then roll out a change and undo it.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Some steps need a few seconds before you see the result. Only one of the two Pods is made unready.

**Initial state**

Both Pods of Deployment m05 are ready. Their readiness probe looks for the file /tmp/ready, and it is there.

**Expected results**

- One Pod becomes unready. The EndpointSlice says ready=false for it, and the number of restarts does not change.
- When the file is back, the Pod is ready again. A change to the Pod template starts a rollout, and you can undo it.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the Deployment and the Service, and wait until two Pods are ready.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m05 --timeout=180s
   )
   ```

## Diagnose

1. Find the readiness probe in the YAML, then see what the EndpointSlice says about each Pod.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get deployment m05 -o yaml
     kubectl --context kind-kv-lab -n kv-lab get endpointslices -l kubernetes.io/service-name=m05 -o yaml
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Delete the file in one Pod and wait until the Pod is not ready. Then check that it was not restarted, and put the file back.

   ```bash
   (
     set -euo pipefail
     pod=$(kubectl --context kind-kv-lab -n kv-lab get pods -l app=m05 -o jsonpath='{.items[0].metadata.name}')
     before=$(kubectl --context kind-kv-lab -n kv-lab get pod "$pod" -o jsonpath='{.status.containerStatuses[0].restartCount}')
     kubectl --context kind-kv-lab -n kv-lab exec "$pod" -- rm /tmp/ready
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready=false "pod/$pod" --timeout=60s
     kubectl --context kind-kv-lab -n kv-lab wait --for="jsonpath={.endpoints[?(@.targetRef.name==\"$pod\")].conditions.ready}=false" endpointslice -l kubernetes.io/service-name=m05 --timeout=60s
     test "$(kubectl --context kind-kv-lab -n kv-lab get pod "$pod" -o jsonpath='{.status.containerStatuses[0].restartCount}')" = "$before"
     kubectl --context kind-kv-lab -n kv-lab get endpointslices -l kubernetes.io/service-name=m05 -o yaml
     kubectl --context kind-kv-lab -n kv-lab exec "$pod" -- touch /tmp/ready
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready "pod/$pod" --timeout=60s
   )
   ```

2. Change the Pod template, wait until the new Pods are ready, and then go back. Every change to the template gets its own number in the history.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab patch deployment m05 --type merge -p '{"spec":{"template":{"metadata":{"annotations":{"release":"two"}}}}}'
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m05 --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab rollout history deployment/m05
     kubectl --context kind-kv-lab -n kv-lab rollout undo deployment/m05
   )
   ```

</details>

## Verify

1. Check that two Pods are ready and that the annotation from the change is gone.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m05 --timeout=180s
     test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m05 -o jsonpath='{.status.readyReplicas}')" = 2
     test -z "$(kubectl --context kind-kv-lab -n kv-lab get deployment m05 -o jsonpath='{.spec.template.metadata.annotations.release}')"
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

- [Container probes](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Deployment rollback](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
