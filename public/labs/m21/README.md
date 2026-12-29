# M21 exercises

## Fix a GPU request that can never be met

Troubleshooting challenge

### Objective

Read a ResourceClaim and the devices in a cluster side by side, and correct the request so that the scheduler can meet it.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m21. You need no GPU. The example driver of the Kubernetes project pretends that every worker has two.

**Initial state**

The driver has published four GPUs, and none of them is in use. Pod m21-model asks for one and stays Pending.

**Expected results**

- The claim is allocated and reserved for the Pod.
- The container sees exactly one GPU.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Start the example driver on both workers, then create a Pod that asks for a GPU.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f driver.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status daemonset/m21-driver --timeout=240s
     for attempt in $(seq 1 30); do
       [ "$(kubectl --context kind-kv-lab -n kv-lab get resourceslices -o name | wc -l)" -ge 2 ] && break
       sleep 1
     done
     kubectl --context kind-kv-lab -n kv-lab apply -f gpu.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for='jsonpath={.status.conditions[?(@.type=="PodScheduled")].reason}=Unschedulable' pod/m21-model --timeout=60s
   )
   ```

### Diagnose

1. Ask the scheduler what is wrong, and look at the claim.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab describe pod m21-model
     kubectl --context kind-kv-lab -n kv-lab get resourceclaims
   )
   ```

2. Compare what the claim asks for with what the nodes have.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get resourceclaimtemplate m21-gpu -o jsonpath='{.spec.spec.devices.requests[0].exactly.selectors[0].cel.expression}{"\n"}'
     kubectl --context kind-kv-lab -n kv-lab get resourceslices -o jsonpath='{range .items[*]}{.spec.nodeName}{":"}{range .spec.devices[*]}{"  "}{.name}{" "}{.capacity.memory.value}{end}{"\n"}{end}'
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Every GPU has 80Gi, and this model needs 40Gi. A claim template cannot be changed, so replace the template and the Pod.

   ```bash
   sed 's/160Gi/40Gi/' gpu.yaml | kubectl --context kind-kv-lab -n kv-lab replace --force --grace-period=1 -f -
   ```

</details>

### Verify

1. Wait for the Pod, then see which GPU it got.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m21-model --timeout=120s
     kubectl --context kind-kv-lab -n kv-lab get resourceclaims
     kubectl --context kind-kv-lab -n kv-lab logs m21-model
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m21-gpu
```

### Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Dynamic Resource Allocation](https://kubernetes.io/docs/concepts/resource-management/dynamic-resource-allocation/)
- [Allocate devices to workloads](https://kubernetes.io/docs/tasks/configure-pod-container/assign-resources/allocate-devices-dra/)
- [DRA example driver](https://github.com/kubernetes-sigs/dra-example-driver)

---

## See a short question wait behind a long one

Guided exercise

### Objective

Send the same short questions through a Service and to the server with the shortest queue, and compare the waiting times.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m21. No model and no GPU is needed. The two servers are simulators that answer at the speed of a small model.

**Initial state**

Two model servers run behind one Service. Each writes one answer at a time and needs a tenth of a second for every token.

**Expected results**

- Through the Service, some short questions wait many seconds.
- Sent to the shortest queue, all of them are answered within a few seconds.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Start the two model servers and a client.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f models.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status statefulset/m21-models --timeout=240s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m21-client --timeout=120s
   )
   ```

### Diagnose

1. Look at the queues, then send six short questions while nobody else is asking.

   ```bash
   (
     set -euo pipefail
     bash ask.sh waiting
     bash ask.sh service
   )
   ```

2. Give one server two long stories to write, and send the same questions again.

   ```bash
   (
     set -euo pipefail
     bash ask.sh busy
     bash ask.sh waiting
     bash ask.sh service
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Give it the two stories again. This time look at the queues first and send the questions to the shorter one.

   ```bash
   (
     set -euo pipefail
     bash ask.sh busy
     bash ask.sh pick
   )
   ```

</details>

### Verify

1. Ask the servers once more, and send the questions to the shorter queue.

   ```bash
   (
     set -euo pipefail
     bash ask.sh waiting
     bash ask.sh pick
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m21-models
```

### Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Gateway API Inference Extension](https://gateway-api-inference-extension.sigs.k8s.io/)
- [llm-d inference simulator](https://github.com/llm-d/llm-d-inference-sim)
