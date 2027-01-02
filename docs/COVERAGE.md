# Concept and scene coverage

Generated from the validated curriculum: 141 lessons, 478 concepts, 277 scenes.

## m23: Start here

| Lesson | Concept | Scene |
| --- | --- | --- |
| m23-l01: Why Kubernetes exists | Container orchestration | m23-l01-problem |
| m23-l01: Why Kubernetes exists | Virtual machines and containers | m23-l01-eras |
| m23-l02: Just enough Linux and YAML | Processes and exit codes | m23-l02-process |
| m23-l02: Just enough Linux and YAML | YAML basics | m23-l02-yaml |
| m23-l03: Run your first app | Your first Deployment | m23-l03-first |
| m23-l03: Run your first app | Practice clusters with kind | m23-l03-first |

## m01: Containers

| Lesson | Concept | Scene |
| --- | --- | --- |
| m01-l01: Containers are processes | Containers | m01-l01-isolation |
| m01-l01: Containers are processes | Linux namespaces | m01-l01-isolation |
| m01-l01: Containers are processes | Control groups | m01-l01-resource-boundary |
| m01-l02: Images and registries | Container images | m01-l02-image-layers |
| m01-l02: Images and registries | Tags and digests | m01-l02-image-layers |
| m01-l02: Images and registries | Registries and image pulls | m01-l02-registry-pull |
| m01-l03: Networking before Kubernetes | Ports and interfaces | m01-l03-port-path |
| m01-l03: Networking before Kubernetes | HTTP request and response | m01-l03-port-path |
| m01-l03: Networking before Kubernetes | DNS resolution | m01-l03-dns |

## m02: What is inside a cluster

| Lesson | Concept | Scene |
| --- | --- | --- |
| m02-l01: Inside a Kubernetes cluster | API server | m02-l01-api-store |
| m02-l01: Inside a Kubernetes cluster | etcd | m02-l01-api-store |
| m02-l01: Inside a Kubernetes cluster | Scheduler | m02-l01-worker |
| m02-l01: Inside a Kubernetes cluster | Controllers | m02-l01-worker |
| m02-l01: Inside a Kubernetes cluster | Kubelet | m02-l01-worker |
| m02-l01: Inside a Kubernetes cluster | Container Runtime Interface | m02-l01-worker |
| m02-l02: Desired state and reconciliation | Reconciliation | m02-l02-reconcile |
| m02-l02: Desired state and reconciliation | Desired and observed state | m02-l02-reconcile |
| m02-l02: Desired state and reconciliation | Eventual convergence and limits | m02-l02-repair |
| m02-l03: From kubectl to a running Pod | Pod request lifecycle | m02-l03-request |
| m02-l03: From kubectl to a running Pod | Node startup and status | m02-l03-startup |

## m03: Describe what you want

| Lesson | Concept | Scene |
| --- | --- | --- |
| m03-l01: Objects, YAML, and apply | Kubernetes objects | m03-l01-object |
| m03-l01: Objects, YAML, and apply | YAML structure | m03-l01-object |
| m03-l01: Objects, YAML, and apply | Metadata and identity | m03-l01-object |
| m03-l01: Objects, YAML, and apply | Spec and status | m03-l01-apply |
| m03-l01: Objects, YAML, and apply | Declarative apply | m03-l01-apply |
| m03-l02: Labels, selectors, and namespaces | Labels and selectors | m03-l02-selection |
| m03-l02: Labels, selectors, and namespaces | Annotations | m03-l02-selection |
| m03-l02: Labels, selectors, and namespaces | Kubernetes namespaces | m03-l02-scope |
| m03-l02: Labels, selectors, and namespaces | Owner references | m03-l02-scope |
| m03-l03: kubectl and your cluster context | kubeconfig | m03-l03-context |
| m03-l03: kubectl and your cluster context | Contexts and namespaces | m03-l03-context |
| m03-l03: kubectl and your cluster context | kubectl inspection workflow | m03-l03-evidence |

## m04: Pods

| Lesson | Concept | Scene |
| --- | --- | --- |
| m04-l01: The Pod lifecycle | Pods and shared resources | m04-l01-boundary |
| m04-l01: The Pod lifecycle | Shared network and volumes | m04-l01-boundary |
| m04-l01: The Pod lifecycle | Pod lifecycle and identity | m04-l01-restart |
| m04-l01: The Pod lifecycle | Restart policy | m04-l01-restart |
| m04-l02: Init containers and sidecars | Regular init containers | m04-l02-init |
| m04-l02: Init containers and sidecars | Restartable sidecars | m04-l02-sidecar |
| m04-l02: Init containers and sidecars | Shared volume collaboration | m04-l02-sidecar |
| m04-l03: Configuration and Secrets | ConfigMaps | m04-l03-config |
| m04-l03: Configuration and Secrets | Configuration update semantics | m04-l03-config |
| m04-l03: Configuration and Secrets | Secrets and confidentiality | m04-l03-secret |

## m05: Keep an app running

| Lesson | Concept | Scene |
| --- | --- | --- |
| m05-l01: Deployments and ReplicaSets | Deployments | m05-l01-ownership |
| m05-l01: Deployments and ReplicaSets | ReplicaSets | m05-l01-ownership |
| m05-l01: Deployments and ReplicaSets | Replicas and availability | m05-l01-scale |
| m05-l02: Rolling updates and rollback | Rolling updates | m05-l02-rollout |
| m05-l02: Rolling updates and rollback | Surge and availability budgets | m05-l02-rollout |
| m05-l02: Rolling updates and rollback | Revision history and rollback | m05-l02-rollback |
| m05-l03: Probes and graceful recovery | Startup probes | m05-l03-probes |
| m05-l03: Probes and graceful recovery | Readiness probes | m05-l03-probes |
| m05-l03: Probes and graceful recovery | Liveness probes | m05-l03-probes |
| m05-l03: Probes and graceful recovery | Graceful termination | m05-l03-termination |

## m06: Connect and find problems

| Lesson | Concept | Scene |
| --- | --- | --- |
| m06-l01: Services and EndpointSlices | Services | m06-l01-selection |
| m06-l01: Services and EndpointSlices | EndpointSlices | m06-l01-selection |
| m06-l01: Services and EndpointSlices | ClusterIP and port mapping | m06-l01-dataplane |
| m06-l01: Services and EndpointSlices | Service forwarding | m06-l01-dataplane |
| m06-l02: DNS and service exposure | Service DNS | m06-l02-dns |
| m06-l02: DNS and service exposure | NodePort | m06-l02-exposure |
| m06-l02: DNS and service exposure | LoadBalancer Services | m06-l02-exposure |
| m06-l02: DNS and service exposure | Exposure and port-forward | m06-l02-exposure |
| m06-l03: Your first debugging workflow | Container logs | m06-l03-startup |
| m06-l03: Your first debugging workflow | Events and conditions | m06-l03-startup |
| m06-l03: Your first debugging workflow | Layered debugging | m06-l03-request |
| m06-l03: Your first debugging workflow | Request-path verification | m06-l03-request |

## m24: Build and release your own app

| Lesson | Concept | Scene |
| --- | --- | --- |
| m24-l01: Build your own image | Dockerfile | m24-l01-build |
| m24-l01: Build your own image | Layer order and the build cache | m24-l01-cache |
| m24-l01: Build your own image | Multi-stage builds | m24-l01-build |
| m24-l01: Build your own image | Tagging and publishing images | m24-l01-build |
| m24-l02: Blue/green and canary releases | Blue/green release | m24-l02-switch |
| m24-l02: Blue/green and canary releases | Canary release | m24-l02-canary |
| m24-l02: Blue/green and canary releases | Weighted traffic with Gateway API | m24-l02-canary |
| m24-l03: Helpers and short-lived storage | Multi-container patterns | m24-l03-helpers |
| m24-l03: Helpers and short-lived storage | Sharing files with emptyDir | m24-l03-helpers |
| m24-l03: Helpers and short-lived storage | Downward API | m24-l03-sources |
| m24-l03: Helpers and short-lived storage | Projected and ephemeral volumes | m24-l03-sources |

## m07: Find a place for every Pod

| Lesson | Concept | Scene |
| --- | --- | --- |
| m07-l01: Requests, limits, and QoS | Resource requests | m07-l01-accounting |
| m07-l01: Requests, limits, and QoS | CPU and memory limits | m07-l01-accounting |
| m07-l01: Requests, limits, and QoS | Quality of Service classes | m07-l01-qos |
| m07-l02: Scheduling constraints | Node selectors and node affinity | m07-l02-affinity |
| m07-l02: Scheduling constraints | Pod affinity and anti-affinity | m07-l02-affinity |
| m07-l02: Scheduling constraints | Taints and tolerations | m07-l02-taints |
| m07-l03: Topology and resource governance | Topology spread constraints | m07-l03-spread |
| m07-l03: Topology and resource governance | ResourceQuota | m07-l03-budget |
| m07-l03: Topology and resource governance | LimitRange | m07-l03-budget |

## m27: CPU, memory and priority

| Lesson | Concept | Scene |
| --- | --- | --- |
| m27-l01: How CPU and memory are really shared | CPU sharing by request | m27-l01-cpu |
| m27-l01: How CPU and memory are really shared | CPU quota and throttling | m27-l01-cpu |
| m27-l01: How CPU and memory are really shared | Out-of-memory kills | m27-l01-memory |
| m27-l01: How CPU and memory are really shared | Node pressure eviction | m27-l01-memory |
| m27-l02: Priority and preemption | PriorityClass | m27-l02-preempt |
| m27-l02: Priority and preemption | Preemption | m27-l02-preempt |
| m27-l02: Priority and preemption | Placeholder capacity | m27-l02-spare |
| m27-l03: Static Pods and placing Pods by hand | Manual scheduling with nodeName | m27-l03-paths |
| m27-l03: Static Pods and placing Pods by hand | Static Pods and mirror Pods | m27-l03-static |
| m27-l03: Static Pods and placing Pods by hand | Kubelet configuration | m27-l03-static |

## m08: How Pods talk to each other

| Lesson | Concept | Scene |
| --- | --- | --- |
| m08-l01: Pod networks and service routing | Container Network Interface | m08-l01-pod-path |
| m08-l01: Pod networks and service routing | Pod-to-Pod routing | m08-l01-pod-path |
| m08-l01: Pod networks and service routing | Service routing implementations | m08-l01-service-path |
| m08-l01: Pod networks and service routing | EndpointSlice readiness | m08-l01-service-path |
| m08-l01: Pod networks and service routing | Kube-proxy rule programming | m08-l01-service-path |
| m08-l01: Pod networks and service routing | eBPF-based Service forwarding | m08-l01-service-path |
| m08-l02: NetworkPolicy and isolation | NetworkPolicy direction and isolation | m08-l02-directions |
| m08-l02: NetworkPolicy and isolation | Additive allow rules | m08-l02-directions |
| m08-l02: NetworkPolicy and isolation | Peer selector logic | m08-l02-selectors |
| m08-l02: NetworkPolicy and isolation | Policy enforcement verification | m08-l02-selectors |
| m08-l03: Ingress, Gateway API, and TLS | Ingress and its controller | m08-l03-attachment |
| m08-l03: Ingress, Gateway API, and TLS | Gateway API attachment | m08-l03-attachment |
| m08-l03: Ingress, Gateway API, and TLS | TLS termination and certificates | m08-l03-tls |

## m25: Networking up close

| Lesson | Concept | Scene |
| --- | --- | --- |
| m25-l01: Inside the Pod network | Virtual cables and the node bridge | m25-l01-path |
| m25-l01: Inside the Pod network | Address ranges for Pods and Services | m25-l01-ranges |
| m25-l01: Inside the Pod network | Routing and overlay networks | m25-l01-path |
| m25-l02: Names and CoreDNS | Service and Pod DNS names | m25-l02-lookup |
| m25-l02: Names and CoreDNS | Search domains and ndots | m25-l02-lookup |
| m25-l02: Names and CoreDNS | CoreDNS and its Corefile | m25-l02-corefile |
| m25-l03: Every kind of Service | NodePort | m25-l03-entry |
| m25-l03: Every kind of Service | LoadBalancer | m25-l03-entry |
| m25-l03: Every kind of Service | ExternalName and Services without selectors | m25-l03-entry |
| m25-l03: Every kind of Service | Traffic policies and session affinity | m25-l03-policy |

## m09: Keep your data

| Lesson | Concept | Scene |
| --- | --- | --- |
| m09-l01: Volumes and persistent claims | Volume lifetimes | m09-l01-lifetime |
| m09-l01: Volumes and persistent claims | PersistentVolumeClaims and PersistentVolumes | m09-l01-lifetime |
| m09-l01: Volumes and persistent claims | Storage access modes | m09-l01-access |
| m09-l01: Volumes and persistent claims | PV reclaim policy | m09-l01-access |
| m09-l02: Dynamic provisioning and CSI | StorageClass and dynamic provisioning | m09-l02-binding |
| m09-l02: Dynamic provisioning and CSI | WaitForFirstConsumer binding | m09-l02-binding |
| m09-l02: Dynamic provisioning and CSI | Container Storage Interface | m09-l02-csi-path |
| m09-l02: Dynamic provisioning and CSI | Volume expansion | m09-l02-csi-path |
| m09-l03: Snapshots and storage recovery | VolumeSnapshot lifecycle | m09-l03-snapshot |
| m09-l03: Snapshots and storage recovery | Snapshot consistency | m09-l03-snapshot |
| m09-l03: Snapshots and storage recovery | Storage restoration | m09-l03-restore |
| m09-l03: Snapshots and storage recovery | Recovery verification | m09-l03-restore |

## m26: Storage up close

| Lesson | Concept | Scene |
| --- | --- | --- |
| m26-l01: Block, file and object storage | Block storage | m26-l01-kinds |
| m26-l01: Block, file and object storage | File storage | m26-l01-kinds |
| m26-l01: Block, file and object storage | Object storage | m26-l01-kinds |
| m26-l01: Block, file and object storage | IOPS, throughput and latency | m26-l01-speed |
| m26-l02: Rescue a volume | Static provisioning | m26-l02-states |
| m26-l02: Rescue a volume | Matching claims and volumes | m26-l02-states |
| m26-l02: Rescue a volume | Recovering a Released volume | m26-l02-rescue |
| m26-l03: Running a database | A single database instance | m26-l03-restart |
| m26-l03: Running a database | Replication and failover | m26-l03-who |
| m26-l03: Running a database | Logical backups | m26-l03-restart |
| m26-l03: Running a database | Database operators | m26-l03-who |

## m10: Pick the right kind of workload

| Lesson | Concept | Scene |
| --- | --- | --- |
| m10-l01: StatefulSets and stable identity | StatefulSet identity | m10-l01-identity |
| m10-l01: StatefulSets and stable identity | Headless Service discovery | m10-l01-identity |
| m10-l01: StatefulSets and stable identity | Per-replica persistent claims | m10-l01-claims |
| m10-l01: StatefulSets and stable identity | Ordered StatefulSet rollout | m10-l01-claims |
| m10-l02: DaemonSets, Jobs, and CronJobs | DaemonSet node-local coverage | m10-l02-daemon |
| m10-l02: DaemonSets, Jobs, and CronJobs | Job completion and retries | m10-l02-completion |
| m10-l02: DaemonSets, Jobs, and CronJobs | CronJob scheduling and concurrency | m10-l02-completion |
| m10-l03: Termination, disruption, and drain | Graceful Pod termination | m10-l03-termination |
| m10-l03: Termination, disruption, and drain | Endpoint removal and connection draining | m10-l03-termination |
| m10-l03: Termination, disruption, and drain | PodDisruptionBudget | m10-l03-drain |
| m10-l03: Termination, disruption, and drain | Node cordon and drain | m10-l03-drain |

## m11: Who may do what

| Lesson | Concept | Scene |
| --- | --- | --- |
| m11-l01: Authentication, RBAC, and ServiceAccounts | API authentication | m11-l01-identity |
| m11-l01: Authentication, RBAC, and ServiceAccounts | ServiceAccounts | m11-l01-identity |
| m11-l01: Authentication, RBAC, and ServiceAccounts | Projected bound tokens | m11-l01-identity |
| m11-l01: Authentication, RBAC, and ServiceAccounts | RBAC roles and bindings | m11-l01-authorization |
| m11-l01: Authentication, RBAC, and ServiceAccounts | Additive authorization permissions | m11-l01-authorization |
| m11-l02: Security contexts and Pod Security | Container security context | m11-l02-process-boundary |
| m11-l02: Security contexts and Pod Security | Filesystem ownership and writable paths | m11-l02-process-boundary |
| m11-l02: Security contexts and Pod Security | Pod Security Standards | m11-l02-admission |
| m11-l02: Security contexts and Pod Security | Pod Security Admission | m11-l02-admission |
| m11-l03: Protecting Secrets and tenant boundaries | Secret encoding and encryption | m11-l03-secret-path |
| m11-l03: Protecting Secrets and tenant boundaries | Credential delivery and rotation | m11-l03-secret-path |
| m11-l03: Protecting Secrets and tenant boundaries | Tenant boundary controls | m11-l03-tenant-controls |
| m11-l03: Protecting Secrets and tenant boundaries | Layered least privilege | m11-l03-tenant-controls |

## m12: Find out what is wrong

| Lesson | Concept | Scene |
| --- | --- | --- |
| m12-l01: Debug the failing workload | Pending workload diagnosis | m12-l01-failure-boundary |
| m12-l01: Debug the failing workload | ImagePullBackOff diagnosis | m12-l01-failure-boundary |
| m12-l01: Debug the failing workload | CrashLoopBackOff diagnosis | m12-l01-failure-boundary |
| m12-l01: Debug the failing workload | Ephemeral debug containers | m12-l01-debug-container |
| m12-l01: Debug the failing workload | Evidence-driven workload debugging | m12-l01-debug-container |
| m12-l02: Debug network and storage failures | Service and EndpointSlice debugging | m12-l02-network-ladder |
| m12-l02: Debug network and storage failures | DNS and path comparison | m12-l02-network-ladder |
| m12-l02: Debug network and storage failures | Network policy diagnosis | m12-l02-network-ladder |
| m12-l02: Debug network and storage failures | Storage lifecycle diagnosis | m12-l02-storage-ladder |
| m12-l02: Debug network and storage failures | Application filesystem access | m12-l02-storage-ladder |
| m12-l03: Metrics, logs, and traces | Metrics and label cardinality | m12-l03-metrics-pipeline |
| m12-l03: Metrics, logs, and traces | Prometheus collection | m12-l03-metrics-pipeline |
| m12-l03: Metrics, logs, and traces | Grafana visualization | m12-l03-metrics-pipeline |
| m12-l03: Metrics, logs, and traces | Structured logs | m12-l03-request-context |
| m12-l03: Metrics, logs, and traces | Distributed tracing | m12-l03-request-context |
| m12-l03: Metrics, logs, and traces | OpenTelemetry collection and context | m12-l03-request-context |

## m13: Release and grow

| Lesson | Concept | Scene |
| --- | --- | --- |
| m13-l01: Kustomize and Helm | Kustomize bases and overlays | m13-l01-overlay |
| m13-l01: Kustomize and Helm | Rendered manifest review | m13-l01-overlay |
| m13-l01: Kustomize and Helm | Helm charts and values | m13-l01-chart-release |
| m13-l01: Kustomize and Helm | Helm release lifecycle | m13-l01-chart-release |
| m13-l02: HPA, VPA, and node autoscaling | Horizontal Pod Autoscaler | m13-l02-hpa-loop |
| m13-l02: HPA, VPA, and node autoscaling | Metrics and request-based utilization | m13-l02-hpa-loop |
| m13-l02: HPA, VPA, and node autoscaling | Vertical Pod Autoscaler | m13-l02-capacity-loops |
| m13-l02: HPA, VPA, and node autoscaling | Node autoscaling | m13-l02-capacity-loops |
| m13-l02: HPA, VPA, and node autoscaling | Scaling feedback interactions | m13-l02-capacity-loops |
| m13-l03: Release configuration and safe delivery | Reproducible release configuration | m13-l03-release-inputs |
| m13-l03: Release configuration and safe delivery | Configuration rollout semantics | m13-l03-release-inputs |
| m13-l03: Release configuration and safe delivery | Readiness-gated delivery | m13-l03-delivery-gates |
| m13-l03: Release configuration and safe delivery | Evidence-based promotion | m13-l03-delivery-gates |
| m13-l03: Release configuration and safe delivery | Rollback compatibility | m13-l03-delivery-gates |

## m31: The cloud native world

| Lesson | Concept | Scene |
| --- | --- | --- |
| m31-l01: The world around Kubernetes | The CNCF and project maturity | m31-l01-maturity |
| m31-l01: The world around Kubernetes | The cloud native landscape | m31-l01-map |
| m31-l01: The world around Kubernetes | Open standards OCI, CRI, CNI and CSI | m31-l01-map |
| m31-l01: The world around Kubernetes | How the Kubernetes community works | m31-l01-maturity |
| m31-l02: What cloud native means | Cloud native principles | m31-l02-pets |
| m31-l02: What cloud native means | The twelve-factor app | m31-l02-pets |
| m31-l02: What cloud native means | Monoliths and microservices | m31-l02-split |
| m31-l02: What cloud native means | Serverless on Kubernetes | m31-l02-split |
| m31-l02: What cloud native means | Roles around the platform | m31-l02-split |
| m31-l03: Fast hands and a calm exam | Generating manifests with kubectl | m31-l03-loop |
| m31-l03: Fast hands and a calm exam | JSONPath, custom columns and sorting | m31-l03-loop |
| m31-l03: Fast hands and a calm exam | Exam strategy | m31-l03-time |

## m14: Inside the API server

| Lesson | Concept | Scene |
| --- | --- | --- |
| m14-l01: What happens to your request | Identity, permission, admission, persistence | m14-l01-request-gates |
| m14-l01: What happens to your request | Mutating webhook and CEL validation | m14-l01-admission-mechanisms |
| m14-l02: Watching for changes and sharing an object | List, resume, and rebuild a watch | m14-l02-watch-cursor |
| m14-l02: Watching for changes and sharing an object | Two managers and one declared field | m14-l02-apply-owners |
| m14-l03: Deleting things, and retiring old versions | A named barrier requires a controller | m14-l03-finalizer-hold |
| m14-l03: Deleting things, and retiring old versions | Garbage collection follows owner identity | m14-l03-owner-uid |
| m14-l03: Deleting things, and retiring old versions | Migrate consumers before removing an API | m14-l03-api-evolution |

## m15: How controllers work

| Lesson | Concept | Scene |
| --- | --- | --- |
| m15-l01: Inside a controller | Observation feeds a cache and a queue | m15-l01-informer-cache |
| m15-l01: Inside a controller | Dedupe, delay, and retry safely | m15-l01-queue-retries |
| m15-l02: Inside the scheduler | Feasibility precedes preference | m15-l02-filter-score |
| m15-l02: Inside the scheduler | A chosen node still needs binding | m15-l02-bind-cycle |
| m15-l03: Who is the boss right now? | Renewal and takeover through the API | m15-l03-lease-election |
| m15-l03: Who is the boss right now? | A Lease does not reject stale external writes | m15-l03-lease-fencing |

## m16: Teach Kubernetes new words

| Lesson | Concept | Scene |
| --- | --- | --- |
| m16-l01: Teach Kubernetes a new word | API registration precedes reconciliation | m16-l01-crd-registration |
| m16-l01: Teach Kubernetes a new word | Representation, storage, and observed generation | m16-l01-crd-version-status |
| m16-l02: Build an operator | WebApp intent becomes ordinary resources | m16-l02-operator-derive |
| m16-l02: Build an operator | Identity is stable while observation advances | m16-l02-operator-status |
| m16-l03: Whose child is this? | Stable names do not grant adoption | m16-l03-operator-owner-check |
| m16-l03: Whose child is this? | Repair a child, then delete the parent | m16-l03-operator-repair-gc |

## m17: Fast enough, big enough

| Lesson | Concept | Scene |
| --- | --- | --- |
| m17-l01: Slow, killed or thrown out? | CPU delays work; memory can terminate it | m17-l01-cpu-memory-boundary |
| m17-l01: Slow, killed or thrown out? | Node pressure differs from a container OOM | m17-l01-pressure-eviction |
| m17-l02: Autoscaling without nasty surprises | Utilization divides usage by requests | m17-l02-hpa-formula |
| m17-l02: Autoscaling without nasty surprises | Demand becomes useful capacity after delays | m17-l02-hpa-feedback |
| m17-l03: How many nodes do you need? | Allocatable capacity must satisfy every constraint | m17-l03-capacity-budget |
| m17-l03: How many nodes do you need? | Headroom covers rollout and failure transitions | m17-l03-headroom-transition |

## m28: Build a cluster yourself

| Lesson | Concept | Scene |
| --- | --- | --- |
| m28-l01: Build a cluster from nothing | Preparing machines | m28-l01-machines |
| m28-l01: Build a cluster from nothing | Building with kubeadm init and join | m28-l01-kubeadm |
| m28-l02: A control plane that survives a failure | One address for the control plane | m28-l02-ha |
| m28-l02: A control plane that survives a failure | Adding and removing control plane machines | m28-l02-ha |
| m28-l03: Repair a broken control plane | Finding the broken part | m28-l03-repair |
| m28-l03: Repair a broken control plane | Tools on the node | m28-l03-repair |

## m18: Keep the cluster alive

| Lesson | Concept | Scene |
| --- | --- | --- |
| m18-l01: What can fail before everything stops? | Quorum counts configured voters | m18-l01-etcd-quorum |
| m18-l01: What can fail before everything stops? | Redundancy requires independent failure domains | m18-l01-failure-domains |
| m18-l02: Certificates and upgrades | Serving identity and client identity are separate | m18-l02-pki-paths |
| m18-l02: Certificates and upgrades | Every intermediate version combination must be supported | m18-l02-safe-upgrade |
| m18-l03: Back up a cluster and bring it back | API state and data-plane bytes need separate backups | m18-l03-backup-boundaries |
| m18-l03: Back up a cluster and bring it back | Restore isolated membership and invalidate stale watch history | m18-l03-offline-restore |

## m22: Nodes, records and images

| Lesson | Concept | Scene |
| --- | --- | --- |
| m22-l01: When a node goes silent | Joining a node | m22-l01-join |
| m22-l01: When a node goes silent | A node that stops reporting | m22-l01-notready |
| m22-l02: Who did what? The audit log | What an audit event holds | m22-l02-record |
| m22-l02: Who did what? The audit log | Audit levels and rule order | m22-l02-levels |
| m22-l03: Images you can trust | Multi-stage builds and scanning | m22-l03-build |
| m22-l03: Images you can trust | Signing and verifying an image | m22-l03-sign |

## m29: Lock the doors

| Lesson | Concept | Scene |
| --- | --- | --- |
| m29-l01: A key of their own for every person | CertificateSigningRequest | m29-l01-badge |
| m29-l01: A key of their own for every person | Users, groups and signing in | m29-l01-badge |
| m29-l02: Check every lock | CIS benchmark and component settings | m29-l02-locks |
| m29-l02: Check every lock | Encryption at rest | m29-l02-etcd |
| m29-l03: Thicker walls around a Pod | seccomp and AppArmor | m29-l03-walls |
| m29-l03: Thicker walls around a Pod | RuntimeClass and sandboxes | m29-l03-walls |
| m29-l03: Thicker walls around a Pod | A small host and closed doors | m29-l03-walls |

## m30: Think like a burglar

| Lesson | Concept | Scene |
| --- | --- | --- |
| m30-l01: Think like a burglar | The phases of an attack | m30-l01-attack |
| m30-l01: Think like a burglar | A map of the threats | m30-l01-layers |
| m30-l02: Catch it in the act | Runtime detection | m30-l02-watch |
| m30-l02: Catch it in the act | Containers that do not change | m30-l02-watch |
| m30-l03: Somebody is inside. What now? | Isolate and collect evidence | m30-l03-response |
| m30-l03: Somebody is inside. What now? | Clean up and learn from it | m30-l03-response |

## m19: Kubernetes for many teams

| Lesson | Concept | Scene |
| --- | --- | --- |
| m19-l01: GitOps: the repository decides | Revision, render, diff, sync, health | m19-l01-gitops-loop |
| m19-l01: GitOps: the repository decides | Drift repair includes an ownership decision | m19-l01-gitops-field-takeover |
| m19-l02: Many teams, one cluster | Namespace scope needs additional isolation controls | m19-l02-tenant-layers |
| m19-l02: Many teams, one cluster | Digest identity is input to a verification policy | m19-l02-artifact-trust |
| m19-l03: Do you need a service mesh? | A mesh secures a defined traffic path | m19-l03-mesh-identity |
| m19-l03: Do you need a service mesh? | Network policy, mesh policy, and provider ownership differ | m19-l03-platform-boundaries |

## m20: Final exercises

| Lesson | Concept | Scene |
| --- | --- | --- |
| m20-l01: Final exercise 1: the shop is up, and nobody gets in | Ready Pods can sit outside a Service selector | m20-l01-stateless-failure |
| m20-l01: Final exercise 1: the shop is up, and nobody gets in | Repair one relationship, then verify a real request | m20-l01-stateless-recovery |
| m20-l02: Final exercise 2: the orders are gone | Persistence preserves deletion as well as data | m20-l02-stateful-loss |
| m20-l02: Final exercise 2: the orders are gone | Restore bytes, then prove a new Pod sees them | m20-l02-stateful-restore |
| m20-l03: Final exercise 3: your own small platform | GitOps owns intention; operator owns implementation | m20-l03-platform-ownership |
| m20-l03: Final exercise 3: your own small platform | Repeat, repair, then collect owned children | m20-l03-platform-recovery |

## m32: Meet the model

| Lesson | Concept | Scene |
| --- | --- | --- |
| m32-l01: What inference is | Training and inference | m32-l01-training |
| m32-l01: What inference is | Weights | m32-l01-training |
| m32-l01: What inference is | Tokens | m32-l01-loop |
| m32-l01: What inference is | Prefill and decode | m32-l01-loop |
| m32-l02: Run your first model server | What a model server does | m32-l02-start |
| m32-l02: Run your first model server | Pinning a model to one version | m32-l02-start |
| m32-l02: Run your first model server | The size of the KV cache | m32-l02-start |
| m32-l02: Run your first model server | Who can reach the server | m32-l02-door |
| m32-l03: Just enough Python and HTTP | A request, a status and a reply | m32-l03-request |
| m32-l03: Just enough Python and HTTP | JSON and Python dictionaries | m32-l03-request |
| m32-l03: Just enough Python and HTTP | Streaming, TTFT and ITL | m32-l03-stream |
| m32-l03: Just enough Python and HTTP | Batching | m32-l03-batch |

## m33: Inside a model

| Lesson | Concept | Scene |
| --- | --- | --- |
| m33-l01: Text becomes tokens | How a tokenizer cuts text | m33-l01-cut |
| m33-l01: Text becomes tokens | The vocabulary | m33-l01-cut |
| m33-l01: Text becomes tokens | Letters, bytes and tokens | m33-l01-cost |
| m33-l01: Text becomes tokens | What a token costs | m33-l01-cost |
| m33-l02: How a model picks the next token | From a number to a list of numbers | m33-l02-layers |
| m33-l02: How a model picks the next token | Layers | m33-l02-layers |
| m33-l02: How a model picks the next token | Queries, keys and values | m33-l02-attention |
| m33-l02: How a model picks the next token | Scores and softmax | m33-l02-layers |
| m33-l03: Chat templates, sampling and stopping | Chat templates | m33-l03-template |
| m33-l03: Chat templates, sampling and stopping | Special tokens | m33-l03-template |
| m33-l03: Chat templates, sampling and stopping | Temperature and top_p | m33-l03-knobs |
| m33-l03: Chat templates, sampling and stopping | How an answer ends | m33-l03-template |

## m34: How a model is made

| Lesson | Concept | Scene |
| --- | --- | --- |
| m34-l01: Training: learn by guessing | One training step | m34-l01-step |
| m34-l01: Training: learn by guessing | Loss | m34-l01-step |
| m34-l01: Training: learn by guessing | Gradients and the learning rate | m34-l01-step |
| m34-l01: Training: learn by guessing | What training costs | m34-l01-memory |
| m34-l02: From a raw model to an assistant | Base models and instruct models | m34-l02-stages |
| m34-l02: From a raw model to an assistant | Learning from example answers | m34-l02-stages |
| m34-l02: From a raw model to an assistant | Learning from preferences and rewards | m34-l02-stages |
| m34-l02: From a raw model to an assistant | Forgetting | m34-l02-forget |
| m34-l03: Read a model folder and choose a model | The files of a model | m34-l03-folder |
| m34-l03: Read a model folder and choose a model | Safetensors | m34-l03-folder |
| m34-l03: Read a model folder and choose a model | Mixture of experts | m34-l03-experts |
| m34-l03: Read a model folder and choose a model | How to choose a model | m34-l03-experts |

## m35: Smaller numbers: quantization

| Lesson | Concept | Scene |
| --- | --- | --- |
| m35-l01: How a number is stored | Bits, range and precision | m35-l01-parts |
| m35-l01: How a number is stored | FP32, FP16 and BF16 | m35-l01-parts |
| m35-l01: How a number is stored | Two kinds of 8 bits | m35-l01-parts |
| m35-l01: How a number is stored | What the chip can calculate | m35-l01-chip |
| m35-l02: What quantization does: 8 and 4 bits | Levels and step size | m35-l02-round |
| m35-l02: What quantization does: 8 and 4 bits | Outliers and groups | m35-l02-groups |
| m35-l02: What quantization does: 8 and 4 bits | GPTQ, AWQ and calibration | m35-l02-groups |
| m35-l02: What quantization does: 8 and 4 bits | W8A8, W4A16 and speed | m35-l02-round |
| m35-l03: 2-bit and 1-bit models | The cliff below 4 bits | m35-l03-cliff |
| m35-l03: 2-bit and 1-bit models | 1.58 bits | m35-l03-born |
| m35-l03: 2-bit and 1-bit models | Training with small weights | m35-l03-born |
| m35-l03: 2-bit and 1-bit models | What a 1-bit model needs from an engine | m35-l03-cliff |

## m36: Life of a request

| Lesson | Concept | Scene |
| --- | --- | --- |
| m36-l01: Prefill and decode in slow motion | The stations of a request | m36-l01-stations |
| m36-l01: Prefill and decode in slow motion | Two very different speeds | m36-l01-stations |
| m36-l01: Prefill and decode in slow motion | A long prompt stops the others | m36-l01-stall |
| m36-l01: Prefill and decode in slow motion | Chunked prefill | m36-l01-stall |
| m36-l02: The KV cache at work | Life without notes | m36-l02-growth |
| m36-l02: The KV cache at work | Blocks come and go | m36-l02-blocks |
| m36-l02: The KV cache at work | Using old notes again | m36-l02-growth |
| m36-l02: The KV cache at work | When the counter is full | m36-l02-blocks |
| m36-l03: What people feel: the four numbers | Four numbers | m36-l03-four |
| m36-l03: What people feel: the four numbers | Percentiles | m36-l03-four |
| m36-l03: What people feel: the four numbers | Fast for one or cheap for all | m36-l03-batching |
| m36-l03: What people feel: the four numbers | Goodput and promises | m36-l03-batching |

## m37: The GPU

| Lesson | Concept | Scene |
| --- | --- | --- |
| m37-l01: Why a GPU and not a CPU | Few strong workers or many simple ones | m37-l01-wide |
| m37-l01: Why a GPU and not a CPU | Two numbers, two limits | m37-l01-limits |
| m37-l01: Why a GPU and not a CPU | How big should the batch be? | m37-l01-limits |
| m37-l01: Why a GPU and not a CPU | What utilization does not say | m37-l01-wide |
| m37-l02: Will it fit? | The sum | m37-l02-sum |
| m37-l02: Will it fit? | What one token costs | m37-l02-calculator |
| m37-l02: Will it fit? | What you can change | m37-l02-calculator |
| m37-l02: Will it fit? | Three ways to run out of memory | m37-l02-sum |
| m37-l03: Drivers, CUDA and other chips | The layers | m37-l03-layers |
| m37-l03: Drivers, CUDA and other chips | Which driver for which image? | m37-l03-mismatch |
| m37-l03: Drivers, CUDA and other chips | From the node to the Pod | m37-l03-layers |
| m37-l03: Drivers, CUDA and other chips | Other chips | m37-l03-mismatch |

## m38: Measure honestly

| Lesson | Concept | Scene |
| --- | --- | --- |
| m38-l01: Load tests that do not lie | Closed and open tests | m38-l01-loops |
| m38-l01: Load tests that do not lie | Little’s law | m38-l01-loops |
| m38-l01: Load tests that do not lie | The load curve | m38-l01-curve |
| m38-l01: Load tests that do not lie | Noise and repeated runs | m38-l01-curve |
| m38-l02: Find the bottleneck | Where the time goes | m38-l02-clock |
| m38-l02: Find the bottleneck | The metrics of vLLM | m38-l02-clock |
| m38-l02: Find the bottleneck | Four limits | m38-l02-limits |
| m38-l02: Find the bottleneck | One change at a time | m38-l02-limits |
| m38-l03: Is the answer still good? | A test set of your own | m38-l03-gate |
| m38-l03: Is the answer still good? | How sure is a score? | m38-l03-coin |
| m38-l03: Is the answer still good? | Compare in pairs | m38-l03-coin |
| m38-l03: Is the answer still good? | People and models as judges | m38-l03-gate |

## m39: Inside vLLM

| Lesson | Concept | Scene |
| --- | --- | --- |
| m39-l01: Continuous batching | The loop of the engine | m39-l01-loop |
| m39-l01: Continuous batching | One batch without filling | m39-l01-flat |
| m39-l01: Continuous batching | What a step costs | m39-l01-flat |
| m39-l01: Continuous batching | How many guests at once? | m39-l01-loop |
| m39-l02: Paged memory for the KV cache | Blocks and their table | m39-l02-table |
| m39-l02: Paged memory for the KV cache | The life of a block | m39-l02-table |
| m39-l02: Paged memory for the KV cache | A chain of fingerprints | m39-l02-hash |
| m39-l02: Paged memory for the KV cache | Who has to go first? | m39-l02-hash |
| m39-l03: The scheduler, chunked prefill and preemption | The order of the plan | m39-l03-plan |
| m39-l03: The scheduler, chunked prefill and preemption | The token budget | m39-l03-plan |
| m39-l03: The scheduler, chunked prefill and preemption | Preemption | m39-l03-push |
| m39-l03: The scheduler, chunked prefill and preemption | Settings and their price | m39-l03-push |

## m40: Build a tiny engine

| Lesson | Concept | Scene |
| --- | --- | --- |
| m40-l01: Build a tiny engine | The file with the weights | m40-l01-model |
| m40-l01: Build a tiny engine | One trip through the model | m40-l01-model |
| m40-l01: Build a tiny engine | The loop that writes | m40-l01-loop |
| m40-l01: Build a tiny engine | Keep the notes | m40-l01-loop |
| m40-l02: Add batching | One long row in code | m40-l02-row |
| m40-l02: Add batching | Write the plan | m40-l02-plan |
| m40-l02: Add batching | Test with more than one guest | m40-l02-plan |
| m40-l02: Add batching | What our loop cannot do | m40-l02-row |
| m40-l03: Add a prefix cache and an API | The book of fingerprints | m40-l03-book |
| m40-l03: Add a prefix cache and an API | Look up a beginning | m40-l03-book |
| m40-l03: Add a prefix cache and an API | The door | m40-l03-door |
| m40-l03: Add a prefix cache and an API | The race against vLLM | m40-l03-door |

## m41: Do less work

| Lesson | Concept | Scene |
| --- | --- | --- |
| m41-l01: Prefix caching | The order of a prompt | m41-l01-order |
| m41-l01: Prefix caching | Long conversations | m41-l01-order |
| m41-l01: Prefix caching | How long do notes live? | m41-l01-life |
| m41-l01: Prefix caching | Hit rate and money | m41-l01-life |
| m41-l02: Quantization in practice | What gets faster, and why | m41-l02-gain |
| m41-l02: Quantization in practice | Which format for which chip? | m41-l02-choose |
| m41-l02: Quantization in practice | Find or make the model | m41-l02-choose |
| m41-l02: Quantization in practice | Accept or reject | m41-l02-gain |
| m41-l03: Speculative decoding | Guess and check | m41-l03-guess |
| m41-l03: Speculative decoding | What a right guess is worth | m41-l03-sum |
| m41-l03: Speculative decoding | Who does the guessing? | m41-l03-guess |
| m41-l03: Speculative decoding | When it hurts | m41-l03-sum |

## m42: Choose an engine

| Lesson | Concept | Scene |
| --- | --- | --- |
| m42-l01: SGLang and structured output | Cross out what is not allowed | m42-l01-mask |
| m42-l01: SGLang and structured output | What a schema cannot do | m42-l01-mask |
| m42-l01: SGLang and structured output | SGLang and its tree | m42-l01-tree |
| m42-l01: SGLang and structured output | Why agents like it | m42-l01-tree |
| m42-l02: TensorRT-LLM, llama.cpp and Ollama | TensorRT-LLM | m42-l02-map |
| m42-l02: TensorRT-LLM, llama.cpp and Ollama | llama.cpp and GGUF | m42-l02-map |
| m42-l02: TensorRT-LLM, llama.cpp and Ollama | Ollama | m42-l02-seats |
| m42-l02: TensorRT-LLM, llama.cpp and Ollama | Old guides | m42-l02-map |
| m42-l03: Which engine for which job? | First what it must do | m42-l03-choose |
| m42-l03: Which engine for which job? | A fair test | m42-l03-choose |
| m42-l03: Which engine for which job? | The night shift decides too | m42-l03-choose |
| m42-l03: Which engine for which job? | Keep the door open | m42-l03-swap |

## m21: Running models on Kubernetes

| Lesson | Concept | Scene |
| --- | --- | --- |
| m21-l01: How a Pod gets a GPU | Allocating a device to a Pod | m21-l01-claim |
| m21-l01: How a Pod gets a GPU | Device plugins and device claims | m21-l01-ways |
| m21-l02: Why model requests break ordinary load balancing | Uneven requests and queues | m21-l02-queue |
| m21-l02: Why model requests break ordinary load balancing | InferencePool and endpoint picker | m21-l02-picker |
| m21-l03: Queueing, starting together, and scaling down | Queues and gang scheduling | m21-l03-gang |
| m21-l03: Queueing, starting together, and scaling down | Scaling a model server from zero | m21-l03-scale |

## m43: A model server on Kubernetes

| Lesson | Concept | Scene |
| --- | --- | --- |
| m43-l01: Probes, shared memory and slow starts | A healthy server is stopped | m43-l01-probes |
| m43-l01: Probes, shared memory and slow starts | Three probes, three questions | m43-l01-probes |
| m43-l01: Probes, shared memory and slow starts | Shared memory | m43-l01-shm |
| m43-l01: Probes, shared memory and slow starts | A calm end | m43-l01-probes |
| m43-l02: Get the weights to the node | Where the minutes go | m43-l02-start |
| m43-l02: Get the weights to the node | Four places for the weights | m43-l02-places |
| m43-l02: Get the weights to the node | Ten servers at once | m43-l02-places |
| m43-l02: Get the weights to the node | The last part | m43-l02-start |
| m43-l03: GPU Operator, DRA and GPU metrics | What a bare machine is missing | m43-l03-operator |
| m43-l03: GPU Operator, DRA and GPU metrics | The GPU Operator | m43-l03-operator |
| m43-l03: GPU Operator, DRA and GPU metrics | The number that lies | m43-l03-busy |
| m43-l03: GPU Operator, DRA and GPU metrics | What to watch | m43-l03-busy |

## m44: One model on many GPUs

| Lesson | Concept | Scene |
| --- | --- | --- |
| m44-l01: Split a model: tensor and pipeline | Cut every layer | m44-l01-tensor |
| m44-l01: Split a model: tensor and pipeline | Cut between layers | m44-l01-pipeline |
| m44-l01: Split a model: tensor and pipeline | Which numbers can be divided | m44-l01-tensor |
| m44-l01: Split a model: tensor and pipeline | Choose a cut | m44-l01-pipeline |
| m44-l02: MoE, expert and data parallelism | Copies of the whole | m44-l02-data |
| m44-l02: MoE, expert and data parallelism | Experts on different GPUs | m44-l02-experts |
| m44-l02: MoE, expert and data parallelism | Everybody steps together | m44-l02-experts |
| m44-l02: MoE, expert and data parallelism | Few guests or many | m44-l02-data |
| m44-l03: The wires: NVLink, RDMA and topology | Four kinds of wires | m44-l03-ladder |
| m44-l03: The wires: NVLink, RDMA and topology | Delay or width | m44-l03-ladder |
| m44-l03: The wires: NVLink, RDMA and topology | Past the processor | m44-l03-rdma |
| m44-l03: The wires: NVLink, RDMA and topology | Place the parts together | m44-l03-rdma |

## m45: One model on many machines

| Lesson | Concept | Scene |
| --- | --- | --- |
| m45-l01: LeaderWorkerSet | The group is the unit | m45-l01-group |
| m45-l01: LeaderWorkerSet | Names and numbers | m45-l01-names |
| m45-l01: LeaderWorkerSet | What the engine needs | m45-l01-names |
| m45-l01: LeaderWorkerSet | Scale and update by group | m45-l01-group |
| m45-l02: Start together or not at all | Half-started groups | m45-l02-half |
| m45-l02: Start together or not at all | A queue with a quota | m45-l02-queue |
| m45-l02: Start together or not at all | A scheduler that thinks in groups | m45-l02-queue |
| m45-l02: Start together or not at all | Which of them? | m45-l02-half |
| m45-l03: When one member dies | A closed group | m45-l03-lost |
| m45-l03: When one member dies | Restart all of it | m45-l03-recover |
| m45-l03: When one member dies | Notice it quickly | m45-l03-lost |
| m45-l03: When one member dies | What it costs | m45-l03-recover |

## m46: Smart routing

| Lesson | Concept | Scene |
| --- | --- | --- |
| m46-l01: Send the request to the right server | One carries, one decides | m46-l01-path |
| m46-l01: Send the request to the right server | Filter, score, pick | m46-l01-score |
| m46-l01: Send the request to the right server | Numbers that are old | m46-l01-score |
| m46-l01: Send the request to the right server | When the picker is gone | m46-l01-path |
| m46-l02: Route by cache and by predicted waiting time | Four caches become one | m46-l02-cache |
| m46-l02: Route by cache and by predicted waiting time | The hot server | m46-l02-hot |
| m46-l02: Route by cache and by predicted waiting time | Stay until it is too full | m46-l02-hot |
| m46-l02: Route by cache and by predicted waiting time | Calculate in milliseconds | m46-l02-cache |
| m46-l03: AI gateways: keys, limits and fallbacks | Two doors | m46-l03-doors |
| m46-l03: AI gateways: keys, limits and fallbacks | Limits in tokens | m46-l03-limit |
| m46-l03: AI gateways: keys, limits and fallbacks | A plan B that works | m46-l03-doors |
| m46-l03: AI gateways: keys, limits and fallbacks | Who waits first | m46-l03-limit |

## m47: Split and share the work

| Lesson | Concept | Scene |
| --- | --- | --- |
| m47-l01: Split prefill from decode | Two jobs that disturb each other | m47-l01-pause |
| m47-l01: Split prefill from decode | The way of a split request | m47-l01-way |
| m47-l01: Split prefill from decode | Who goes to the reader? | m47-l01-way |
| m47-l01: Split prefill from decode | Two kinds of servers | m47-l01-pause |
| m47-l02: Move and store the KV cache: NIXL, LMCache, Mooncake | Move, or read again? | m47-l02-road |
| m47-l02: Move and store the KV cache: NIXL, LMCache, Mooncake | More places for the notes | m47-l02-tiers |
| m47-l02: Move and store the KV cache: NIXL, LMCache, Mooncake | Who is who | m47-l02-tiers |
| m47-l02: Move and store the KV cache: NIXL, LMCache, Mooncake | What has to match | m47-l02-road |
| m47-l03: When splitting is a mistake | What splitting costs | m47-l03-chat |
| m47-l03: When splitting is a mistake | A fair opponent | m47-l03-chat |
| m47-l03: When splitting is a mistake | The ratio moves | m47-l03-ratio |
| m47-l03: When splitting is a mistake | When one half fails | m47-l03-ratio |
