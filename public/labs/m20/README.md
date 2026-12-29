# M20 exercises

## Bring a web app back from an outage

Troubleshooting challenge

### Objective

Find out where the way from the client to the app is broken, and repair only that.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m20. Leave the Deployment and the client as they are.

**Initial state**

The Deployment m20-web has two ready copies, but requests to the Service m20-web fail. The Pod m20-client is there for testing.

**Expected results**

- The Service finds the Pods that were there all along.
- m20-client gets the web page under the same name as before.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Start the app, its Service and a client.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f stateless.yaml
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m20-web --timeout=180s
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready pod/m20-client --timeout=180s
   )
   ```

### Diagnose

1. Compare the labels of the Pods with the Service, look at the endpoints, and send a request from the client.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m20-web --show-labels
     kubectl --context kind-kv-lab -n kv-lab get service m20-web -o yaml
     kubectl --context kind-kv-lab -n kv-lab get endpointslices -l kubernetes.io/service-name=m20-web
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m20-client -- sh -c 'if wget -qO- -T 2 http://m20-web >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_FAILED ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_FAILED
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Correct the selector of the Service. The Deployment is healthy, so leave it alone.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab patch service m20-web --type merge -p '{"spec":{"selector":{"app":"m20-web"}}}'
   ```

</details>

### Verify

1. Send the same request from the same client again.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m20-web --timeout=90s
     result=
     for attempt in $(seq 1 30); do
       result=$(kubectl --context kind-kv-lab -n kv-lab exec m20-client -- sh -c 'if wget -qO- -T 2 http://m20-web >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1
       [ "$result" = HTTP_OK ] && break
       sleep 1
     done
     printf "%s\n" "$result"
     test "$result" = HTTP_OK
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m20-stateless
```

### Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)

---

## Restore a deleted file and replace its Pod

Troubleshooting challenge

### Objective

Bring a deleted file back from a backup, and prove that it is still there in a new Pod.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m20. The file is small and nobody else is writing to it. A real database needs its own backup tool.

**Initial state**

The starter writes a small file of 19 bytes to a volume, saves a copy on your computer, and deletes the original. The claim is still bound.

**Expected results**

- The restored file is the same as the backup.
- It is still the same in a new Pod with the same claim.

### Setup

1. Write the file, save a copy, and lose the original on purpose.

   ```bash
   bash capstone-stateful.sh start
   ```

### Diagnose

1. Look at the claim, the empty folder, and the size of your backup.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get pvc m20
     kubectl --context kind-kv-lab -n kv-lab exec m20-data -- ls -la /data
     directory=$(python3 backup-path.py m20)
     wc -c < "$directory/orders.csv"
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Copy the file back with kubectl cp. The script compares every byte right away.

   ```bash
   bash capstone-stateful.sh restore
   ```

2. Replace the Pod. The new one gets the same claim.

   ```bash
   bash capstone-stateful.sh replace
   ```

</details>

### Verify

1. Read the file in the new Pod, and compare its size and its checksum with the backup.

   ```bash
   bash capstone-stateful.sh verify
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m20-stateful
```

### Clean up

1. Remove the Pod and the claim. The backup stays on your computer until you delete it.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Persistent Volumes](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)
- [kubectl cp](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_cp/)

---

## Run a small platform with clear owners

Guided exercise

### Objective

See how the owner of an order and the operator that carries it out work together, without getting in each other’s way.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m20. The operator is the Python program that you know from lab m16. Both labs use the same CRD.

**Initial state**

kv-gitops has ordered the WebApp m20-platform. The operator has built a Deployment and a ConfigMap. Now kv-human wants to change the order.

**Expected results**

- kv-human is refused, and more rounds of the operator change nothing.
- A deleted ConfigMap comes back. When the WebApp goes, Kubernetes removes everything that belongs to it.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Install the CRD, order a WebApp as kv-gitops, and let the operator go round once.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f crd.yaml
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Established crd/webapps.labs.kv.example --timeout=60s
     kubectl --context kind-kv-lab -n kv-lab apply --server-side --field-manager=kv-gitops -f platform.yaml
     python3 webapp-reconciler.py --once
     kubectl --context kind-kv-lab -n kv-lab rollout status deployment/m20-platform --timeout=180s
   )
   ```

### Diagnose

1. Look at who owns what. Then let kv-human try to change the order. This should be refused.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get webapp m20-platform -o yaml --show-managed-fields
     kubectl --context kind-kv-lab -n kv-lab get deployment m20-platform -o yaml --show-managed-fields
     if result=$(kubectl --context kind-kv-lab -n kv-lab apply --server-side --field-manager=kv-human -f platform-conflict.yaml 2>&1); then
       echo 'Expected an SSA field conflict' >&2; exit 1
     fi
     printf '%s\n' "$result" | grep -i conflict
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Let the operator go round twice more. The Deployment must stay the same object.

   ```bash
   (
     set -euo pipefail
     before=$(kubectl --context kind-kv-lab -n kv-lab get deployment m20-platform -o jsonpath='{.metadata.uid}:{.metadata.generation}')
     python3 webapp-reconciler.py --iterations 2 --interval 1
     test "$(kubectl --context kind-kv-lab -n kv-lab get deployment m20-platform -o jsonpath='{.metadata.uid}:{.metadata.generation}')" = "$before"
   )
   ```

2. Delete the ConfigMap, and let the operator repair it. Then delete the WebApp itself.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab delete configmap m20-platform
     python3 webapp-reconciler.py --once
     test "$(kubectl --context kind-kv-lab -n kv-lab get configmap m20-platform -o jsonpath='{.data.index\.html}')" = gitops-declared-page
     kubectl --context kind-kv-lab -n kv-lab delete webapp m20-platform --wait=true
   )
   ```

</details>

### Verify

1. Wait until Kubernetes has removed the Deployment and the ConfigMap. The operator is not running.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab wait --for=delete deployment/m20-platform --timeout=90s
     kubectl --context kind-kv-lab -n kv-lab wait --for=delete configmap/m20-platform --timeout=90s
   )
   ```

### Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Server-Side Apply](https://kubernetes.io/docs/reference/using-api/server-side-apply/)
- [Garbage collection](https://kubernetes.io/docs/concepts/architecture/garbage-collection/)
