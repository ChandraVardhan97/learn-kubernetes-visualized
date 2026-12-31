# Repair a model server that never gets ready

Troubleshooting challenge

## Objective

Find out why Kubernetes stops a healthy model server again and again, give it the time that it needs, and then make its start much shorter.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m43. This is a real model on your processor, so you need no GPU.
- An internet connection. The image has about 320 MB, and the weights have 386 MB. They are fetched several times, on purpose.
- If other labs left a container called kv-model running, stop it first. Both need the processor.

**Initial state**

One model server runs in the cluster. It fetches its weights at each start, with 10 MB per second. It has never answered a question.

**Expected results**

- The server is ready, and has not been restarted.
- It answers a question.
- After you delete its Pod, the next one is ready in a few seconds, and not after three quarters of a minute.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Start the server, and wait until Kubernetes has lost its patience once.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f server.yaml
     for attempt in $(seq 1 60); do
       restarts=$(kubectl --context kind-kv-lab -n kv-lab get pods -l app=m43-model -o jsonpath='{.items[0].status.containerStatuses[0].restartCount}' 2>/dev/null || true)
       [ "${restarts:-0}" -ge 1 ] && break
       sleep 5
     done
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m43-model
   )
   ```

## Diagnose

1. Who stops it, and why? Read the events of the Pod.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab describe pod -l app=m43-model | sed -n '/^Events/,$p'
   ```

2. What was the server doing at that moment? Read the last words of the container before.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab logs deployment/m43-model --previous
     kubectl --context kind-kv-lab -n kv-lab get deployment m43-model -o jsonpath='{.spec.template.spec.containers[0].livenessProbe}{"\n"}'
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. The server needs more time for its start. Give it a startup probe, and measure how long it really takes. Then ask it something.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab patch deployment m43-model --patch-file patience-patch.yaml
     bash when.sh
     bash ask.sh
   )
   ```

2. It works. Now delete the Pod, as a broken machine would, and measure again.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab delete pod -l app=m43-model
     bash when.sh
   )
   ```

3. All weights were fetched again. Fetch them once into a volume that stays, and let the server read them from there.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f weights.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=complete job/m43-fetch --timeout=900s
     kubectl --context kind-kv-lab -n kv-lab patch deployment m43-model --patch-file shelf-patch.yaml
     bash when.sh
   )
   ```

</details>

## Verify

1. Delete the Pod once more, measure, and ask again.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab delete pod -l app=m43-model
     bash when.sh
     bash ask.sh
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

- [Configure liveness, readiness and startup probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)
- [Persistent volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [llama.cpp: HTTP server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md)
