# Local labs

The catalog has 56 labs. Eleven of them, m32 to m42, belong to the Inference course: they run a model in Docker and do not touch the practice cluster. Three more labs of that course, two in m21 and one in m43, use the cluster. The other 42 are the Kubernetes labs: at least one for each of the 30 modules, with three capstones in m20 and two labs each in m18, m22, m28 and m29, then six optional practice challenges. The lab data under src/data supplies both the website and the generated README for each download. Manifests and helpers live under public/labs. Use the complete ZIP to keep each exercise’s files together.

## Create the disposable environment

Install Docker Desktop, Bash, curl and Python 3. The bundle setup selects and checksum-verifies kind **v0.33.0** and kubectl **v1.37.0** for the host OS and CPU. Docker must be running and able to pull public images. Allow enough memory for a control plane and workers. 6–8 GiB available to Docker is a starting point. Offline restore needs resources for another control plane.

Use Bash in Terminal on macOS and Ubuntu's Bash shell on Windows. The website's [platform setup instructions](https://learn-k8s.chandubodduluri.com/labs/#setup) cover Docker Desktop and WSL 2 integration. On Windows, extract into the Ubuntu home directory.

The node image is pinned to the multiarchitecture digest published by the [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0):

```
kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
```

From the extracted bundle directory containing `kind.yaml`:

```bash
bash setup.sh && source ./lab-env.sh
```

Run `source ./lab-env.sh` from the bundle in any new Bash shell. It selects the local tools and the dedicated kubeconfig. All lab scripts verify `kind-kv-lab` maps to the expected cluster and that its API node names match `kind get nodes --name kv-lab`. Every Kubernetes operation explicitly selects the context. Namespaced operations select `kv-lab`. A missing dependency, absent cluster or identity mismatch fails before the exercise changes resources.

Application images use explicit version tags (`nginx:1.28.0-alpine`, `busybox:1.37.0`). These tags are repeatable version choices but can be republished; production supply chains should resolve and retain digests. The kind node is digest pinned. The example Secret is a disposable teaching value.

## Execute and verify

Follow the README in the downloaded exercise directory. Run Setup, inspect the diagnostic evidence, and attempt the task before opening Solution. Use Verify to check the result, then follow Clean up. Some guided demonstrations also use a convenience runner called run.sh.

Contributors can regenerate and test the downloads with:

```bash
npm run build:lab-downloads
npm run verify:labs
bash scripts/run-labs.sh m06
bash scripts/run-labs.sh inference
bash scripts/run-labs.sh all
```

The integration runner accepts an optional ZIP path as its second argument. It extracts that archive and runs the same setup and published command blocks against a fresh three-node kind cluster with a private kubeconfig. It requires that the names kv-lab, kv-recovery and kv-build are free. It verifies cleanup after every exercise. The full run also checks interrupted finalizer cleanup and validates manifests with Kubernetes server dry-run. Offline restore gets up to 30 minutes for its restore command because it starts and stops a second cluster. See [the run report](labs-report.md) for historical execution evidence.

If a pull fails during offline recovery, try pulling the exact etcd image named in the Docker error from the same shell. The recovery tool uses the image from the recovery cluster's etcd Pod. Follow the credential-helper troubleshooting in the bundle README if Docker cannot retrieve credentials for that image.

### Release check for the shared ZIP

Before deploying a changed lab bundle, use an Apple Silicon Mac and a fresh Windows installation with Ubuntu on WSL 2. Download the ZIP from the release candidate's preview site. Confirm its SHA-256 matches the candidate's `dist/labs/kv-labs.zip` and record the hash and platform versions.

1. Follow the public setup instructions with no preinstalled lab binaries. Check that all three nodes are Ready, run the m23 commands on the page, then clean up its resources and cluster.
2. From the candidate's source checkout with its locked Node dependencies installed, run `bash scripts/run-labs.sh all /absolute/path/to/downloaded/kv-labs.zip`. Use Bash inside Ubuntu on Windows and keep the ZIP on the Ubuntu filesystem.
3. Require all 46 procedures and per-exercise cleanups to pass, including the offline restore and the final disposable cluster cleanup. Record the results in the PR before releasing. Keep the publish step pending if either supported release environment fails or has not been verified.

Use smoke for a representative subset, all for the complete catalog, or pass an exercise ID such as m20-stateful or p02. Running m18 selects snapshot capture. Selecting m18-offline-restore also captures its prerequisite snapshot. The static validator checks the instructions, ZIP parity, namespaces, and Bash, Python and YAML syntax. With kubeconform on PATH, it checks compatible standard manifests against Kubernetes 1.37 schemas.

## Lab coverage

| Module | Exercise | Boundary |
| --- | --- | --- |
| m23 | First Deployment, a deleted Pod that comes back, and scaling | Nothing outside the cluster |
| m32 | A small model on the processor, one answer in one piece and one as a stream | Needs Docker with 4 GB of memory, better 6 GB, and about 12 GB of free disk space. The server listens on 127.0.0.1 only. The model stays in the volume kv-models until `bash cleanup.sh --all` |
| m33 | How text is cut into tokens, the chat template, temperature, top_p and three ways to end an answer | The same server, model and volume as m32. Only one of the model labs can run at a time |
| m34 | Training a tiny model, its loss, fine-tuning on questions, forgetting, and mixing in old text | PyTorch from the image of m32, on the processor, without network. Three trainings of about one minute or less on four cores |
| m35 | Number formats, rounding to 8, 4, 3, 2 and 1 bits, perplexity, real 8-bit and 4-bit files, training with three values | llama.cpp tools with a pinned digest, and the model of m32 from the same volume. The rounding to low bits is done in PyTorch, because the smallest llama.cpp formats do not fit the rows of this model |
| m36 | Cold start, reading and writing speed, prefix caching, the cost without a KV cache, a long prompt that stops others, the shared workload with 1 to 8 guests | The server of m32. Without the cache means one request per token, each with its own cache salt |
| m37 | Memory of three models on three GPUs, blocks and guests, preemption, a start that fails, a prediction that is tested | The sums need Python only. Then the server of m32 with 64, 16 and 128 MiB for its cache |
| m38 | Closed and open load tests, a load curve with goodput, a saved baseline, three servers with one bad setting each, 60 questions with a long and a short menu | One healthy vLLM server and three slow ones, all with the model of m32. The numbers jump on a busy computer, and the lab says so |
| m39 | Eight guests on a cache with 11 blocks, a picture of who writes, waits and is pushed out, fewer places, twice the memory, the cost of one step | The server of m32 with 64 and 128 MiB for its cache. A pushed-out guest loses time and no tokens |
| m40 | An engine in Python with three gaps: the KV cache, batching with a budget, a prefix cache. Then an API and a race against vLLM | PyTorch from the image of m32. `engine.py` starts slow and right, and `engine_solution.py` holds our version |
| m41 | Four jobs with the time first and last in the prompt, weights of 16, 8 and 4 bits with a quality test in pairs, n-gram guesses alone and with eight guests | vLLM and the llama.cpp server with pinned digests. The smaller files are made once and stay in the volume kv-models |
| m42 | The shared workload with one and eight guests on two engines, and 24 orders as JSON with and without a schema | vLLM and the llama.cpp server with pinned digests. A schema makes 24 of 24 answers readable |
| m43 | A model server that is stopped while it fetches its weights, a startup probe, a Job that fills a volume, start times before and after | llama.cpp server with a pinned digest and a small model with 8 bits. The download is limited to 10 MB per second |
| m01 | Container process, hostname, Pod IP and HTTP port | No internet exposure |
| m02 | Deployment → ReplicaSet → replacement Pod | No application state replication |
| m03 | Apply, UID, labels and annotation | No active-context change |
| m04 | Init ordering, shared emptyDir, ConfigMap and Secret | Companion is a regular container |
| m05 | Readiness and EndpointSlice, rollout and undo | Probe effect differs from restart |
| m06 | DNS, Service selector and EndpointSlice | No cloud load balancer installed |
| m24 | Build an image, load it into kind, release it and go back | Needs Docker; the image stays on this computer |
| m07 | Burstable resources and unschedulable placement | No host resource exhaustion |
| m27 | A Pod that waits, and a PriorityClass that makes room | Small requests on one node; no real shortage |
| m08 | Baseline, deny and allow HTTP policy probes | Dataplane enforcement must be measured |
| m25 | An egress policy that blocks DNS, and the rule that repairs it | Needs an enforcing dataplane, like m08 |
| m09 | PVC file survives consuming Pod replacement | No node-loss or CSI snapshot claim |
| m26 | Bring back the data of a Released volume | Local volume on one node; no cloud disk |
| m10 | Stable identity, per-node work, Job/CronJob and PDB | No drain of the shared node |
| m11 | RBAC allow/deny and restricted container settings | Impersonation tests authorization |
| m12 | Crash evidence and broken Service diagnosis | No observability stack installed |
| m13 | Kustomize render and HPA conditions | Resource HPA requires Metrics Server |
| m31 | Five short exam tasks against the clock | Practice only; the real exam has other tasks |
| m14 | SSA conflict and a terminating finalizer | No real external cleanup operation |
| m15 | Lease inspection, repeated apply and bounded watch | Manual Lease is not leader election |
| m16 | CRD schema and Python polling operator | No production controller framework |
| m17 | Container OOM with a bounded memory allocation | No node eviction or capacity benchmark |
| m28 | Build a cluster with kubeadm; repair a control plane that is down | Three containers in a second cluster called kv-build; not real machines |
| m18 | etcd snapshot and optional offline restoration | No HA/quorum or production DR proof |
| m22 | Repair a silent kubelet; find a Secret reader in the audit log | Changes files on nodes of the practice cluster, and puts them back |
| m29 | Sign and deny certificate requests; close an open kubelet | Changes the settings of one worker, and puts them back |
| m30 | Find a strange process, isolate its Pod and save the traces | The program is harmless; quarantine needs an enforcing dataplane, like m08 |
| m19 | Declarative drift replay and Argo CD compatibility research | Replay is not a running GitOps controller |
| m20 | Three complete cumulative procedures | File backup is not database backup |

## Six optional practice challenges

| ID | Task | Verification |
| --- | --- | --- |
| p01 | Correct a Service backend port | The original client reaches the same Service. |
| p02 | Tolerate a teaching taint | The Pod lands on the designated worker, then cleanup restores its metadata. |
| p03 | Recover an unbound claim with the correct class | The replacement claim binds and the mounted marker is readable. |
| p04 | Grant one cross-namespace read | The named ConfigMap is accessible while other reads and writes remain denied. |
| p05 | Repair an app that crashes | Every new Pod starts and stays ready. |
| p06 | Move an app from Ingress to Gateway API | The Gateway answers the same requests, and the Ingress is gone. |

## Three cumulative capstones

1. **Stateless operations:** inspect healthy Pods, the Service selector and EndpointSlices; observe a failed client request; repair the selector and assert HTTP recovery. Resources: `m20/stateless.yaml`, runner: `capstone-stateless.sh`.
2. **Stateful recovery:** write a PVC file, stream a backup outside the cluster, delete the file, restore it, compare its content, then replace the Pod and verify persistence. Resources: `m20/stateful.yaml`, runner: `capstone-stateful.sh`. The backup must not be confused with a database-consistent backup or snapshot.
3. **GitOps and operator:** declare a WebApp through SSA manager `kv-gitops`, reject a conflicting `kv-human` spec update, reconcile with a separate operator manager, verify repeated desired state, delete an owned ConfigMap and repair it, then delete the custom resource and assert owner-reference garbage collection. Runner: `capstone-platform.sh`. It models declarative ownership with actual APIs; select and verify a supported Argo CD / Kubernetes pair separately to explore continuous Git reconciliation.

## Add-on dependencies and material limits

**NetworkPolicy:** creating a policy object does not establish isolation. An enforcing CNI/policy controller is required. kind introduced out-of-the-box support through kube-network-policies in [v0.24.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.24.0); do not repeat the outdated blanket claim that all default kind networks ignore policies. m08 probes the exact installed dataplane. If deny traffic still succeeds, it exits with an explicit message and requires a compatible enforcing implementation before the policy exercise can be considered successful. [Kubernetes policy requirements](https://kubernetes.io/docs/concepts/services-networking/network-policies/).

**Storage snapshots:** the default local-path StorageClass provides local persistence, not a snapshot-capable CSI backend. VolumeSnapshot CRDs, a snapshot controller, a supporting CSI driver and a matching VolumeSnapshotClass are required for snapshot exercises. m09 deliberately proves Pod replacement persistence. m20 performs an actual file backup/restore. [Snapshot prerequisites](https://kubernetes.io/docs/concepts/storage/volume-snapshots/).

**Autoscaling:** Metrics Server supplies the resource metrics API needed by CPU/memory HPA. Requests must be declared, and a controlled load plus sufficient observation time is needed to prove scaling. m13 reports absent metrics without claiming scaling. VPA and cloud node autoscalers are additional controllers. [HPA requirements](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/).

**Private runtime outputs:** m18 snapshot capture/recovery and m20 file recovery share `backup-path.py`. Their default is `<OS-temp>/kubernetes-visualized-<uid>/m18` or `/m20`, with owned mode-0700 directories and umask 077. Both runners print the selected path. Use `python3 backup-path.py m18` (or `m20`) from that module directory to retrieve it; use the same explicit `KV_LAB_BACKUP_DIR` override for capture and recovery if choosing a durable private location. The resolver refuses public/dist destinations from this checkout after resolving symlinks, as well as symlink artifact files. OS temporary storage is not a durable backup service; preserve wanted data separately. Neither a direct repository run nor the integration runner defaults outputs into static assets.

**Control plane:** kind nodes share one physical host. Even a multi-control-plane kind topology cannot validate real failure domains, infrastructure HA or production RTO/RPO. m18 snapshots etcd and includes a separate offline rehearsal. Snapshot data contains Secrets; protect the backup and do not publish it with site assets. The script never restores over the source cluster. Real recovery must also preserve PKI, encryption keys, volume data and other external dependencies. [etcd recovery](https://etcd.io/docs/v3.7/op-guide/recovery/).

**GitOps, meshes, ingress and telemetry:** their controllers are not implicitly present because a resource is accepted. m19's Argo CD guide is research-only: the reviewed 3.5 matrix lists Kubernetes 1.33–1.36, excluding the 1.37 baseline. The old 3.2.3 recipe has been withdrawn. A supported pair and separate runtime verification are prerequisites for adding a runnable extension. Service meshes, Ingress/Gateway controllers, certificate automation, OpenTelemetry collectors, Prometheus and Grafana require separate setup and trust choices.

## Cleanup

Every module runner creates labeled resources and its cleanup script removes them. m16 and m20 share a namespaced WebApp API; their cleanup removes their custom resources. Delete `webapps.labs.kv.example` only after both exercises are finished. Removing a PVC destroys local data when its reclaim policy is Delete. Preserve wanted backups outside the cluster before cleanup.

```bash
# Only after all lab work is finished:
source ./lab-env.sh && kind delete cluster --name kv-lab
# If one of the extra clusters still exists, from the bundle directory:
bash m18/cleanup-recovery.sh
bash m28/cleanup.sh
```

Do not substitute a production cluster name into these destructive commands. The scripts' fixed names are an intentional scope boundary.

All common lab runners, the standalone WebApp operator and offline recovery now fail before cluster actions unless the invoked client is kubectl v1.37.x, matching the pinned server minor version. In this checkout, place the checksum-verified runtime first with `export PATH="$PWD/.runtime/bin:$PATH"` from the repository root. Downloaded bundles require the documented client installation on PATH.

## Run them on GitHub

The workflow **Run the labs on a real cluster** does the same on a GitHub runner, for one lab or for all of them. It starts by itself when a pull request changes a lab. For broken labs it also proves that `check.sh` fails before the repair and passes after it.
