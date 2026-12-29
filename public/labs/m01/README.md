# Run a container on its own and one in a Pod

Guided exercise

## Objective

Start one container with Docker and one in a Kubernetes Pod, then find out which one answers a web request, and at which address.

## Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Docker is running and can download the BusyBox and nginx images.

**Initial state**

There is no Pod called m01 yet. The Docker command starts a small program that ends after a moment. resources.yaml describes a Pod with nginx.

**Expected results**

- The container prints its name and its user, then stops.
- Pod m01 gets its own IP address, and nginx answers on port 80 inside the Pod.

## Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Run one container with Docker, and create the Pod with Kubernetes.

   ```bash
   (
     set -euo pipefail
     docker run --rm --name kv-lab-m01-process busybox:1.37.0 sh -c 'hostname; id; echo process-complete'
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m01 --timeout=180s
   )
   ```

## Diagnose

1. Look at the address of the Pod, its node, its image and the state of its container.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pod m01 -o wide
     kubectl --context kind-kv-lab -n kv-lab describe pod m01
   )
   ```

## Solution

<details>
<summary>Reveal solution</summary>

1. Run a small web client inside the Pod. In there, 127.0.0.1 means the Pod itself.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab exec m01 -- wget -qO- -T 3 http://127.0.0.1:80
   ```

</details>

## Verify

1. Check that the Pod has an address and shows the nginx page.

   ```bash
   (
     set -euo pipefail
     test -n "$(kubectl --context kind-kv-lab -n kv-lab get pod m01 -o jsonpath='{.status.podIP}')"
     kubectl --context kind-kv-lab -n kv-lab exec m01 -- wget -qO- -T 3 http://127.0.0.1:80 | grep -F 'Welcome to nginx!'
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

- [Pods](https://kubernetes.io/docs/concepts/workloads/pods/)
