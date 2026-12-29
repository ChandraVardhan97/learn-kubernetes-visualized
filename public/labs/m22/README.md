# M22 exercises

## Bring a NotReady node back

Troubleshooting challenge

### Objective

Go from a silent node to the reason its kubelet does not start, repair it, and check that no Pod had to move.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m22. The starter changes a file on kv-lab-worker2, which is a container on your machine. Cleanup repairs it if you stop halfway.

**Initial state**

One of the two workers has stopped reporting. A Pod runs on each worker.

**Expected results**

- kv-lab-worker2 is Ready, and its kubelet keeps running.
- The Pod on that node is the same one as before.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Start two Pods, one per worker, and let something go wrong on a node.

   ```bash
   bash break-node.sh
   ```

### Diagnose

1. Look from the outside: which node, since when, and what does the control plane know?

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get nodes
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m22-web -o wide
     kubectl --context kind-kv-lab describe node kv-lab-worker2 | sed -n '/^Conditions/,/^Addresses/p'
   )
   ```

2. Go to the machine. Ask systemd about the kubelet, then read its last words.

   ```bash
   (
     set -euo pipefail
     docker exec kv-lab-worker2 systemctl status kubelet --no-pager | head -n 8 || true
     docker exec kv-lab-worker2 journalctl -u kubelet --no-pager -o cat -n 60 | grep 'command failed' | tail -n 1
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. The configuration names a certificate file that does not exist. Look at what is there, correct the path, and start the kubelet again.

   ```bash
   (
     set -euo pipefail
     docker exec kv-lab-worker2 ls /etc/kubernetes/pki
     docker exec kv-lab-worker2 grep clientCAFile /var/lib/kubelet/config.yaml
     docker exec kv-lab-worker2 sed -i 's#pki/cluster-ca.crt#pki/ca.crt#' /var/lib/kubelet/config.yaml
     docker exec kv-lab-worker2 systemctl restart kubelet
   )
   ```

</details>

### Verify

1. Wait for the node, then look at the age and the restarts of its Pod.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready node/kv-lab-worker2 --timeout=120s
     kubectl --context kind-kv-lab -n kv-lab get nodes
     kubectl --context kind-kv-lab -n kv-lab get pods -l app=m22-web -o wide
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m22-node
```

### Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Nodes](https://kubernetes.io/docs/concepts/architecture/nodes/)
- [Node status](https://kubernetes.io/docs/reference/node/node-status/)
- [Troubleshooting kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/)

---

## Find out who keeps reading a Secret

Troubleshooting challenge

### Objective

Use the audit log to find an app that reads a Secret too often, take away its access, and see that the log shows the refusals.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m22. The starter turns on audit logging, which restarts the API server of the practice cluster. Cleanup turns it off again.

**Initial state**

Three apps run in the namespace. Only m22-backup should read the Secret m22-payroll, once a night. Somebody reads it all the time.

**Expected results**

- The app that should not read the Secret gets the answer 403.
- m22-backup can still read it.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Turn on audit logging and start the apps. The API server is away for up to a minute.

   ```bash
   bash start-audit.sh
   ```

### Diagnose

1. Count the reads of the Secret for each caller, then look at a whole line of the log.

   ```bash
   (
     set -euo pipefail
     bash who.sh
     docker exec kv-lab-control-plane tail -n 1 /var/log/kubernetes/audit/audit.log
   )
   ```

2. Find out what allows it.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab get rolebindings -l lab=m22 -o wide
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Remove the binding that gives m22-report its access. The other one stays.

   ```bash
   kubectl --context kind-kv-lab -n kv-lab delete rolebinding m22-shared-access
   ```

</details>

### Verify

1. Wait for a few more tries, then count again. This time only look at the last seconds.

   ```bash
   (
     set -euo pipefail
     since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
     sleep 15
     bash who.sh "$since"
     kubectl --context kind-kv-lab -n kv-lab auth can-i get secret/m22-payroll --as=system:serviceaccount:kv-lab:m22-backup
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m22-audit
```

### Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Auditing](https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/)
- [Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/)
- [Using RBAC authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
