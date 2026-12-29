# M28 exercises

## Build a cluster from three empty machines

Guided exercise

### Objective

Turn an empty machine into a control plane with kubeadm, give it a network, and let a worker join.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m28. The three machines are containers called kv-build-control-plane, kv-build-worker and kv-build-worker2. No cluster with the name kv-build may exist.
- Docker needs about 3 GB of free memory in addition to your practice cluster. The practice cluster itself is not touched.

**Initial state**

Three machines have Linux, containerd, kubelet and kubeadm. There is no cluster on them.

**Expected results**

- Both nodes are Ready: one control plane and one worker.
- CoreDNS is running, so the scheduler, the network and a node are working together.

### Setup

1. Make the three machines. This takes one or two minutes.

   ```bash
   bash machines.sh
   ```

### Diagnose

1. Look at the first machine. The tools are there, but the folder for the control plane is empty.

   ```bash
   (
     set -euo pipefail
     docker exec kv-build-control-plane kubeadm version -o short
     docker exec kv-build-control-plane ls -A /etc/kubernetes/manifests
     echo "Nothing in there yet."
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Build the control plane. Read what goes by. Real machines do not need the last option of the first command.

   ```bash
   (
     set -euo pipefail
     docker exec kv-build-control-plane kubeadm init --config /lab/cluster.yaml --ignore-preflight-errors=all
     docker exec kv-build-control-plane ls /etc/kubernetes/manifests
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl get nodes
   )
   ```

2. Install the network, and wait until the node is Ready.

   ```bash
   (
     set -euo pipefail
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl apply -f /lab/network.yaml
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl wait --for=condition=Ready node --all --timeout=180s
   )
   ```

3. Let a worker join, with a new token.

   ```bash
   (
     set -euo pipefail
     join=$(docker exec kv-build-control-plane kubeadm token create --print-join-command)
     docker exec kv-build-worker $join --ignore-preflight-errors=all
   )
   ```

</details>

### Verify

1. Wait for the worker and for CoreDNS.

   ```bash
   (
     set -euo pipefail
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl wait --for=create node/kv-build-worker --timeout=60s
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl wait --for=condition=Ready node/kv-build-control-plane node/kv-build-worker --timeout=180s
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl rollout status -n kube-system deployment/coredns --timeout=180s
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl get nodes
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m28
```

### Clean up

1. Throw the three machines away. If you want to go on with the lessons, wait with this.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Creating a cluster with kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/)
- [Installing kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/)

---

## Repair a control plane that does not answer

Troubleshooting challenge

### Objective

Find out on the machine itself why the API server does not start, and repair it with one change.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m28. If the machines from the first exercise are still there, remove them with bash cleanup.sh.
- Do not reset the machine and do not build it again. In real life, the data of the cluster would be gone.

**Initial state**

A small cluster was running on two of the machines. Then somebody changed something, and now kubectl gets no answer.

**Expected results**

- The API server answers again, and both nodes are Ready.
- There are exactly four files in the folder for static Pods.

### Setup

1. Make the machines. This takes one or two minutes.

   ```bash
   bash machines.sh
   ```

2. Build a cluster on them.

   ```bash
   bash build.sh
   ```

3. Let something go wrong.

   ```bash
   bash break.sh
   ```

### Diagnose

1. Try it from the outside. Then ask on the machine whether the kubelet is running, and which containers there are.

   ```bash
   (
     set -euo pipefail
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl --request-timeout=5s get nodes || true
     docker exec kv-build-control-plane systemctl is-active kubelet
     docker exec kv-build-control-plane crictl ps -a
   )
   ```

2. Read the last words of the API server.

   ```bash
   docker exec kv-build-control-plane sh -c 'tail -n 3 $(ls -t /var/log/pods/kube-system_kube-apiserver-*/kube-apiserver/*.log | head -n 1)' | cut -c1-300
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. It calls etcd at port 2378, and etcd listens at 2379. Compare the two files, and correct the one that is wrong.

   ```bash
   (
     set -euo pipefail
     docker exec kv-build-control-plane grep -E 'listen-client-urls|etcd-servers' /etc/kubernetes/manifests/etcd.yaml /etc/kubernetes/manifests/kube-apiserver.yaml
     docker exec kv-build-control-plane sed -i 's#127.0.0.1:2378#127.0.0.1:2379#' /etc/kubernetes/manifests/kube-apiserver.yaml
   )
   ```

</details>

### Verify

1. Wait for the API server. The kubelet starts it by itself, which can take a minute or two. Then look at the whole cluster.

   ```bash
   (
     set -euo pipefail
     for attempt in $(seq 1 60); do
       docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl --request-timeout=3s get --raw=/readyz >/dev/null 2>&1 && break
       sleep 3
     done
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl wait --for=condition=Ready node/kv-build-control-plane node/kv-build-worker --timeout=180s
     docker exec -e KUBECONFIG=/etc/kubernetes/admin.conf kv-build-control-plane kubectl get pods -n kube-system
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m28-repair
```

### Clean up

1. Throw the three machines away.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Troubleshooting kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/)
- [Debugging nodes with crictl](https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/)
- [Create static Pods](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/)
