# M29 exercises

## Give one person a badge, and turn another away

Troubleshooting challenge

### Objective

Read two requests for a certificate, approve the harmless one, deny the dangerous one, and give the new colleague only the rights they need.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m29. You need openssl, which macOS and Ubuntu already have.
- Asha belongs to the group bakers. This group may look at everything in the namespace kv-lab, and change nothing. Call the RoleBinding m29-bakers.
- Put the access for Asha into the file asha.kubeconfig. The script badge.sh does that when the certificate is there.

**Initial state**

Two requests are waiting, m29-asha and m29-helper. Nobody has looked at them yet.

**Expected results**

- Asha can sign in as herself, and may list the Pods in kv-lab.
- She may not delete anything, and sees nothing in other namespaces.
- The other request has been denied.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Let two people ask for a badge.

   ```bash
   bash start.sh
   ```

### Diagnose

1. Do not trust the name of the object. Read what is in each request.

   ```bash
   (
     set -euo pipefail
     for name in m29-asha m29-helper; do
       echo "$name"
       kubectl --context kind-kv-lab -n kv-lab get csr $name -o jsonpath='{.spec.request}' | python3 -c 'import base64,sys; sys.stdout.buffer.write(base64.b64decode(sys.stdin.read()))' | openssl req -noout -subject
     done
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. The second one wants to be in kubeadm:cluster-admins. That is the group of admin.conf, and it may do everything. So deny it, and approve only Asha.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab certificate deny m29-helper
     kubectl --context kind-kv-lab -n kv-lab certificate approve m29-asha
     kubectl --context kind-kv-lab -n kv-lab get csr -l lab=m29
   )
   ```

2. Put her kubeconfig together, and open one door for her group.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab wait --for=jsonpath='{.status.certificate}' csr/m29-asha --timeout=30s >/dev/null
     bash badge.sh
     kubectl --context kind-kv-lab -n kv-lab create rolebinding m29-bakers --clusterrole=view --group=bakers
   )
   ```

</details>

### Verify

1. Put on her shoes: use only her file.

   ```bash
   (
     set -euo pipefail
     kubectl --kubeconfig asha.kubeconfig auth whoami
     kubectl --kubeconfig asha.kubeconfig get pods
     kubectl --kubeconfig asha.kubeconfig auth can-i delete pods || true
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m29
```

### Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Certificates and CertificateSigningRequests](https://kubernetes.io/docs/reference/access-authn-authz/certificate-signing-requests/)
- [Issue a certificate for a client](https://kubernetes.io/docs/tasks/tls/certificate-issue-client-csr/)

---

## Close the side door of a kubelet

Troubleshooting challenge

### Objective

Find the node whose kubelet answers strangers, and make it ask for a badge again.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Work in m29. The starter changes a file on one of the workers, which is a container on your machine. Cleanup puts it back if you stop halfway.

**Initial state**

All nodes are Ready. But the kubelet on one of them answers everybody, even without a certificate.

**Expected results**

- Every kubelet answers a stranger with 401.
- All nodes are Ready.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Let somebody forget to close a door.

   ```bash
   bash open-door.sh
   ```

### Diagnose

1. Pull the handle on every node, without a badge.

   ```bash
   bash rattle.sh
   ```

2. Compare the settings of the open kubelet with those of a closed one.

   ```bash
   (
     set -euo pipefail
     for node in kv-lab-worker kv-lab-worker2; do
       echo "$node"
       docker exec $node sed -n -e '/^  anonymous:/,/enabled/p' -e '/^  mode:/p' /var/lib/kubelet/config.yaml
     done
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Switch off anonymous access, let the kubelet ask the API server who may do what, and restart it.

   ```bash
   (
     set -euo pipefail
     docker exec kv-lab-worker2 sed -i -e '/^  anonymous:/,/enabled:/s/enabled: true/enabled: false/' -e 's/^  mode: AlwaysAllow/  mode: Webhook/' /var/lib/kubelet/config.yaml
     docker exec kv-lab-worker2 systemctl restart kubelet
   )
   ```

</details>

### Verify

1. Wait for the kubelet, then pull the handles again.

   ```bash
   (
     set -euo pipefail
     for attempt in $(seq 1 30); do
       docker exec kv-lab-worker2 curl -sk -o /dev/null https://localhost:10250/healthz && break
       sleep 1
     done
     kubectl --context kind-kv-lab -n kv-lab wait --for=condition=Ready node/kv-lab-worker2 --timeout=120s
     bash rattle.sh
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m29-kubelet
```

### Clean up

1. Remove everything this lab has created.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [Kubelet authentication and authorization](https://kubernetes.io/docs/reference/access-authn-authz/kubelet-authn-authz/)
- [Set kubelet parameters with a configuration file](https://kubernetes.io/docs/tasks/administer-cluster/kubelet-config-file/)
