# M18 exercises

## Take a snapshot of the cluster

Guided exercise

### Objective

Put a marker into the cluster, take a snapshot of etcd, and keep the file outside of the cluster.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Keep the file if you want to do the next lab, the restore. All Secrets of the practice cluster are in it, so do not send it to anyone.

**Initial state**

The practice cluster is running. The file resources.yaml has a ConfigMap that will be your marker.

**Expected results**

- The ConfigMap contains captured-before-disaster.
- The file kv-lab.db is in a private folder on your computer, and it is not empty. On the node, no copy is left.

### Setup

1. Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.

   ```bash
   bash -c 'source ./_common.sh'
   ```

2. Create the marker, and find the Pod of etcd.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab apply -f resources.yaml
     kubectl --context kind-kv-lab -n kube-system get pod etcd-kv-lab-control-plane -o wide
   )
   ```

### Diagnose

1. Look at the marker, and check that the API server is healthy.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab -n kv-lab get configmap m18 -o yaml
     kubectl --context kind-kv-lab get --raw=/readyz
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Take the snapshot. The script shows etcd the right certificates, copies the file to your computer, and removes the copy on the node.

   ```bash
   bash run.sh
   ```

</details>

### Verify

1. Check the marker, the file on your computer, and that nothing is left on the node.

   ```bash
   (
     set -euo pipefail
     directory=$(python3 backup-path.py m18)
     test -s "$directory/kv-lab.db"
     test "$(kubectl --context kind-kv-lab -n kv-lab get configmap m18 -o jsonpath='{.data.marker}')" = captured-before-disaster
     docker exec kv-lab-control-plane test ! -e /var/lib/etcd/kv-lab.db
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m18
```

### Clean up

1. Remove the marker. The snapshot stays on your computer for the restore.

   ```bash
   bash cleanup.sh
   ```

### Official references

- [etcd 3.7 disaster recovery](https://etcd.io/docs/v3.7/op-guide/recovery/)

---

## Bring the snapshot back to life in a second cluster

Guided exercise

### Objective

Restore the snapshot into a second cluster and find your marker there, while the first cluster keeps running.

### Requirements & expected results

**Requirements**

- Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.
- Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.
- Do the lab before this one first, and keep its file.
- Docker needs room for a second cluster with one node. No cluster with the name kv-recovery may exist. Read RECOVERY.md before you start.

**Initial state**

The practice cluster is healthy, and kv-lab.db is there. There is no second cluster yet.

**Expected results**

- The second cluster knows the ConfigMap m18 with captured-before-disaster.
- The first cluster still answers. Cleaning up removes only the second one.

### Setup

1. Check that the snapshot is there and that the name of the second cluster is free.

   ```bash
   (
     set -euo pipefail
     directory=$(python3 backup-path.py m18)
     test -s "$directory/kv-lab.db"
     [[ "$(kind get clusters 2>/dev/null)" != *kv-recovery* ]]
   )
   ```

### Diagnose

1. Check that the first cluster is healthy, and where its etcd is running.

   ```bash
   (
     set -euo pipefail
     kubectl --context kind-kv-lab get --raw=/readyz
     kubectl --context kind-kv-lab -n kube-system get pod etcd-kv-lab-control-plane -o wide
   )
   ```

### Solution

<details>
<summary>Reveal solution</summary>

1. Start the restore. The script makes the cluster kv-recovery, stops its API server and etcd, builds a new data folder from the snapshot, and starts both again.

   ```bash
   bash restore-offline.sh
   ```

</details>

### Verify

1. Look for the marker in the second cluster, and check that the first one still answers.

   ```bash
   (
     set -euo pipefail
     directory=$(python3 backup-path.py m18)
     marker=$(KUBECONFIG="$directory/recovery.kubeconfig" kubectl --context kind-kv-recovery -n kv-lab get configmap m18 -o jsonpath='{.data.marker}')
     test "$marker" = captured-before-disaster
     kubectl --context kind-kv-lab get --raw=/readyz
   )
   ```

Or let the lab check your work. It tells you what is still missing:

```bash
bash check.sh m18-offline-restore
```

### Clean up

1. Delete the second cluster. The snapshot stays on your computer until you delete it.

   ```bash
   bash cleanup-recovery.sh
   ```

### Official references

- [etcd 3.7 disaster recovery](https://etcd.io/docs/v3.7/op-guide/recovery/)
