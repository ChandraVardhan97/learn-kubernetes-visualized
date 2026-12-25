import type { NodeKind } from '../lib/scene-types';

export type TraceActor = { kind: NodeKind; label: string; area: string; x: number; y: number };

export type TraceEvent = {
  id: string;
  title: string;
  from: string;
  to: string;
  detail: string;
  field: string;
  before: string;
  after: string;
};

export type EventTrace = {
  label: string;
  scope: string;
  model: string;
  actors: Record<string, TraceActor>;
  events: readonly TraceEvent[];
  lab: { href: string; label: string; question: string; answer: string; check: string };
};

const traces: Readonly<Record<string, EventTrace | undefined>> = {
  'm06-l01-dataplane': {
    label: 'Inspect the request',
    scope: 'A ClusterIP connection in a cluster using kube-proxy in iptables mode. Start with how the node gets its forwarding rules, then follow one HTTP request.',
    model: 'Illustrative addresses and playback timing. The client already knows the Service IP. TCP handshake and other packet fields are omitted.',
    actors: {
      controller: { kind: 'control', label: 'EndpointSlice controller', area: 'Control plane', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      proxy: { kind: 'control', label: 'kube-proxy', area: 'Node process', x: 528, y: 53 },
      client: { kind: 'pod', label: 'Client Pod', area: '10.244.1.5', x: 112, y: 166 },
      rules: { kind: 'service', label: 'Forwarding rules', area: 'Node kernel', x: 320, y: 166 },
      backend: { kind: 'pod', label: 'Ready nginx Pod', area: '10.244.1.7:80', x: 528, y: 166 },
    },
    events: [
      {
        id: 'publish-endpoints', title: 'Publish eligible endpoints', from: 'controller', to: 'api',
        detail: 'The controller records the addresses and readiness of the Service’s matching Pods. An unready Pod can still appear in an EndpointSlice.',
        field: 'EndpointSlice ready addresses', before: 'No address published yet', after: '10.244.1.7:80 is ready',
      },
      {
        id: 'install-rules', title: 'Install node rules', from: 'proxy', to: 'rules',
        detail: 'kube-proxy watches Services and EndpointSlices and uses that state to configure the node. This work can happen before any client connects.',
        field: 'Eligible forwarding target for 10.96.0.42:8080', before: 'No rule for this Service yet', after: '10.244.1.7:80',
      },
      {
        id: 'connect', title: 'Connect to the Service', from: 'client', to: 'rules',
        detail: 'The client opens a TCP connection to the Service IP on port 8080. The node matches that destination to the Service’s forwarding rules.',
        field: 'Connection destination at the client', before: 'No connection', after: '10.96.0.42:8080',
      },
      {
        id: 'rewrite-destination', title: 'Rewrite the destination', from: 'rules', to: 'backend',
        detail: 'The node rewrites the destination to the chosen Pod IP and its target port. The HTTP request reaches nginx over the resulting connection.',
        field: 'Packet destination', before: '10.96.0.42:8080', after: '10.244.1.7:80',
      },
      {
        id: 'reply', title: 'Nginx sends HTTP 200', from: 'backend', to: 'rules',
        detail: 'Nginx answers from the Pod’s address. The kernel has the connection’s address translation recorded.',
        field: 'HTTP response', before: 'Awaiting a response', after: '200 OK from nginx',
      },
      {
        id: 'deliver-reply', title: 'Deliver the reply', from: 'rules', to: 'client',
        detail: 'The node reverses the destination translation for the return traffic. To the client, the reply comes from the same Service address it called.',
        field: 'Reply source', before: '10.244.1.7:80', after: '10.96.0.42:8080',
      },
    ],
    lab: {
      href: '/labs/m06/', label: 'Verify this in the Service lab',
      question: 'If the Service selector stops matching, which will fail first, the DNS lookup or the HTTP request?',
      answer: 'DNS can still return the Service IP. With no matching Pods, forwarding has no eligible backend, so the HTTP request fails.',
      check: 'Compare the Service selector, EndpointSlice readiness, and HTTP from the original client before and after the repair.',
    },
  },
  'm02-l03-request': {
    label: 'Inspect the Pod startup',
    scope: 'Follow the first successful apply of a standalone Pod called path-demo, from the API request through the first Ready report.',
    model: 'This is one possible successful sequence. The timeline is illustrative. Node setup and runtime calls are grouped.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      etcd: { kind: 'storage', label: 'etcd', area: 'Control plane storage', x: 528, y: 53 },
      scheduler: { kind: 'control', label: 'Scheduler', area: 'Control plane', x: 112, y: 166 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'worker-a', x: 320, y: 166 },
      runtime: { kind: 'control', label: 'Container runtime', area: 'worker-a', x: 528, y: 166 },
    },
    events: [
      {
        id: 'submit-pod', title: 'Submit the Pod', from: 'cli', to: 'api',
        detail: 'kubectl sends the Pod manifest. The API authenticates and authorizes the request and applies its admission and validation checks before storage.',
        field: 'Pod name in the request', before: 'Manifest on your machine', after: 'path-lab/path-demo submitted',
      },
      {
        id: 'store-pod', title: 'Store the Pod', from: 'api', to: 'etcd',
        detail: 'The API persists a Pod object and can acknowledge creation. A Pod can exist in the API while its node assignment is still empty.',
        field: 'Pod API record', before: 'Absent', after: 'Stored with a UID and no assigned node',
      },
      {
        id: 'bind-pod', title: 'Bind the Pod to a worker', from: 'scheduler', to: 'api',
        detail: 'The scheduler chooses a suitable worker and submits a binding. The node assignment tells the kubelet which Pod to start.',
        field: 'spec.nodeName', before: 'Unset', after: 'worker-a',
      },
      {
        id: 'start-container', title: 'Start the container', from: 'kubelet', to: 'runtime',
        detail: 'The kubelet observes the assignment and works with the runtime to prepare the Pod and start its nginx container. The image can already be cached.',
        field: 'Container state on worker-a', before: 'Waiting to start', after: 'Running',
      },
      {
        id: 'report-ready', title: 'Report Ready', from: 'kubelet', to: 'api',
        detail: 'After the Pod meets its readiness requirements, the kubelet reports that condition. kubectl wait can now observe Ready through the API.',
        field: 'status.conditions (Ready)', before: 'False or not yet reported', after: 'True',
      },
    ],
    lab: {
      href: '/labs/m02/', label: 'Verify startup in the reconciliation lab',
      question: 'A Pod has a node name and its container is still waiting. Which steps have completed?',
      answer: 'The API record exists and the scheduler has assigned a node. The kubelet still has work to do before it can report Ready.',
      check: 'Observe a replacement Pod with a new UID and compare its node, events, and Ready condition.',
    },
  },
  'm05-l02-rollout': {
    label: 'Inspect the rollout',
    scope: 'Follow rollout-demo from nginx 1.27.5 to 1.28.0. Three replicas are desired, with maxSurge: 1, maxUnavailable: 0, and minReadySeconds: 5.',
    model: 'The trace shows one healthy rollout. Playback time is illustrative. ReplicaSet writes go through the API server. Other failures and overlap with terminating Pods are outside these counts.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      old: { kind: 'object', label: 'Old ReplicaSet', area: 'nginx 1.27.5', x: 112, y: 166 },
      api: { kind: 'control', label: 'API server', area: 'Deployment and Pod state', x: 320, y: 53 },
      deployment: { kind: 'control', label: 'Deployment controller', area: 'Rollout decisions', x: 320, y: 166 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'First replacement Pod', x: 528, y: 53 },
      replacement: { kind: 'object', label: 'New ReplicaSet', area: 'nginx 1.28.0', x: 528, y: 166 },
    },
    events: [
      {
        id: 'update-template', title: 'Update the Pod template', from: 'cli', to: 'api',
        detail: 'kubectl sets the image on the Deployment. The changed template starts a rollout. The existing Pods still use the old image.',
        field: 'Deployment template image', before: 'nginx:1.27.5', after: 'nginx:1.28.0',
      },
      {
        id: 'use-surge', title: 'Use the surge slot', from: 'deployment', to: 'replacement',
        detail: 'The Deployment controller creates or finds the ReplicaSet for the new template and sets its target to one. That ReplicaSet creates the extra Pod while all three old replicas remain desired.',
        field: 'Desired replicas (old / new)', before: '3 / 0', after: '3 / 1',
      },
      {
        id: 'report-first-ready', title: 'The first replacement reports Ready', from: 'kubelet', to: 'api',
        detail: 'The new Pod passes its readiness check. Its Ready condition starts the five-second window before the rollout can count it as available.',
        field: 'First replacement Pod Ready', before: 'False', after: 'True',
      },
      {
        id: 'count-replacement', title: 'Count the replacement as available', from: 'api', to: 'deployment',
        detail: 'The replacement has stayed Ready for at least five seconds. There are now four available Pods in this snapshot, so the rollout can remove one old replica and retain three.',
        field: 'Available Pods (old / new)', before: '3 / 0', after: '3 / 1',
      },
      {
        id: 'retire-old-replica', title: 'Make room for another replacement', from: 'deployment', to: 'old',
        detail: 'The controller reduces the old ReplicaSet’s target. The old ReplicaSet removes one of its Pods. The one-replica surge slot can be used again.',
        field: 'Desired replicas (old / new)', before: '3 / 1', after: '2 / 1',
      },
      {
        id: 'complete-rollout', title: 'Finish with three updated Pods', from: 'deployment', to: 'api',
        detail: 'The controller repeats the exchange until three updated replicas are available and the old ReplicaSet is scaled to zero. kubectl rollout status can now report success.',
        field: 'Deployment updated replicas', before: '1 updated', after: '3 updated and available',
      },
    ],
    lab: {
      href: '/labs/m05/', label: 'Verify a rollout and undo in the Deployment lab',
      question: 'The first new Pod is Ready for only two seconds. Can the Deployment retire an old replica yet?',
      answer: 'It must wait for the new Pod to be Ready for all five seconds. At the two-second mark, the three old Pods still supply the full availability budget.',
      check: 'In the two-replica exercise, change a Pod template annotation. Compare rollout status and revision history, then undo and verify that the previous template is active.',
    },
  },
  'm07-l02-affinity': {
    label: 'Inspect the placement',
    scope: 'Add a third worker to the lesson’s example. The client Pod requires workload=tools and prefers the zone containing a cache Pod.',
    model: 'This snapshot gives the two eligible nodes equal scores from other plugins so the affinity preference decides. The scheduler evaluates its cached view of Pods and Nodes.',
    actors: {
      api: { kind: 'control', label: 'API server', area: 'Unassigned client Pod', x: 112, y: 53 },
      scheduler: { kind: 'control', label: 'Scheduler', area: 'Placement decision', x: 320, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'worker-a', x: 112, y: 166 },
      candidates: { kind: 'node', label: 'Candidate workers', area: 'Cached node and Pod data', x: 528, y: 53 },
    },
    events: [
      {
        id: 'read-pending-pod', title: 'Observe the unassigned Pod', from: 'api', to: 'scheduler',
        detail: 'The scheduler observes a new client Pod without a node assignment. It reads the required worker label and the preferred affinity to Pods labeled app=cache.',
        field: 'Client Pod scheduling state', before: 'Stored without a node', after: 'Queued for placement',
      },
      {
        id: 'filter-workers', title: 'Filter out an ineligible worker', from: 'scheduler', to: 'candidates',
        detail: 'Worker-b has workload=general, so it fails the hard workload=tools requirement. Workers a and c match and satisfy the other modeled requirements.',
        field: 'Workers eligible for scoring', before: 'worker-a, worker-b, worker-c', after: 'worker-a, worker-c',
      },
      {
        id: 'rank-feasible-workers', title: 'Score the two feasible workers', from: 'scheduler', to: 'candidates',
        detail: 'The cache Pod runs in zone=east, the same zone as worker-a. Worker-c is in zone=west and remains eligible. With other scores equal, the affinity preference ranks worker-a first.',
        field: 'Placement preference', before: 'worker-a and worker-c both fit', after: 'worker-a ranks first',
      },
      {
        id: 'record-binding', title: 'Record the binding', from: 'scheduler', to: 'api',
        detail: 'The scheduler asks the API to bind the Pod to worker-a. The confirmed assignment is visible as spec.nodeName.',
        field: 'spec.nodeName', before: 'Unset', after: 'worker-a',
      },
      {
        id: 'observe-binding', title: 'The assigned kubelet can start work', from: 'api', to: 'kubelet',
        detail: 'The kubelet on worker-a observes the assignment. Starting containers and reporting readiness are separate steps.',
        field: 'Worker responsible for startup', before: 'No assigned worker', after: 'worker-a',
      },
    ],
    lab: {
      href: '/labs/m07/', label: 'Verify a hard constraint in the placement lab',
      question: 'Could worker-b win if a cache Pod moved into its zone?',
      answer: 'Worker-b would still fail the workload=tools requirement. Only workers that pass the filters can be ranked.',
      check: 'Compare the lab’s unschedulable Pod with the eligible Pod. Read the FailedScheduling event and nodeSelector, then check the assigned node on the eligible Pod.',
    },
  },
  'm14-l02-watch-cursor': {
    label: 'Inspect the watch',
    scope: 'A reader lists ConfigMaps, watches the same scope, then recovers when its last saved version is no longer available.',
    model: 'Cursor A, B, and C stand for resourceVersion values returned by the API. Replay the values unchanged in a real request. This example uses a traditional list followed by a watch, with no fixed expiry time.',
    actors: {
      client: { kind: 'pod', label: 'Watch client', area: 'ConfigMap reader', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'ConfigMap collection', x: 320, y: 53 },
      cache: { kind: 'storage', label: 'Local cache', area: 'Reader’s object view', x: 112, y: 166 },
      writer: { kind: 'pod', label: 'ConfigMap writer', area: 'Same namespace', x: 528, y: 53 },
    },
    events: [
      {
        id: 'list-configmaps', title: 'List the ConfigMaps', from: 'api', to: 'client',
        detail: 'The list response contains the matching objects. The client builds its local view and keeps the collection resourceVersion as the point to watch from.',
        field: 'List metadata.resourceVersion', before: 'No initial cursor', after: 'Cursor A',
      },
      {
        id: 'start-watch', title: 'Watch from the list version', from: 'client', to: 'api',
        detail: 'The client starts a watch for the same namespace and label selector. The saved cursor lets it receive changes after the list snapshot, including changes made before the watch connection opened.',
        field: 'Watch resourceVersion parameter', before: 'No watch open', after: 'Cursor A',
      },
      {
        id: 'write-configmap', title: 'A writer changes the ConfigMap', from: 'writer', to: 'api',
        detail: 'The API accepts a change to data.message. The reader’s local cache catches up when it processes the watch event.',
        field: 'Stored data.message', before: 'fixed-point', after: 'release-two',
      },
      {
        id: 'apply-modified-event', title: 'Apply the MODIFIED event', from: 'api', to: 'client',
        detail: 'The server sends the modified object. The client updates its local copy and saves that event’s version, cursor B.',
        field: 'Cached data.message', before: 'fixed-point', after: 'release-two',
      },
      {
        id: 'resume-watch', title: 'Reconnect from the last processed event', from: 'client', to: 'api',
        detail: 'The watch disconnects. When the reader reconnects, it requests changes after the last version it processed.',
        field: 'Resume resourceVersion parameter', before: 'Disconnected', after: 'Cursor B',
      },
      {
        id: 'history-expired', title: 'The cursor is too old', from: 'api', to: 'client',
        detail: 'In this run the server no longer has the history needed to resume from cursor B. It reports 410 Gone, so the client needs a fresh list.',
        field: 'Watch response', before: 'Resume requested with cursor B', after: '410 Gone',
      },
      {
        id: 'rebuild-cache', title: 'List again and rebuild the cache', from: 'client', to: 'cache',
        detail: 'The reader lists the same scope again and rebuilds its local view from the returned objects. It can recover current state even though some intermediate events are unavailable.',
        field: 'Cached ConfigMap and list version', before: 'Stale view at cursor B', after: 'Fresh snapshot at cursor C',
      },
      {
        id: 'restart-watch', title: 'Watch from the fresh snapshot', from: 'client', to: 'api',
        detail: 'The client opens a new watch with the resourceVersion from its fresh list. Events after that snapshot can bring the cache forward again.',
        field: 'Watch resourceVersion parameter', before: 'Expired watch at cursor B', after: 'New watch at cursor C',
      },
    ],
    lab: {
      href: '/labs/m15/', label: 'Open a ConfigMap watch in the controller lab',
      question: 'The server returns 410 Gone. Can retrying cursor B recover the missing events?',
      answer: 'The client should rebuild its view from a new list and start watching from the returned version. Some intermediate changes may be unavailable.',
      check: 'Use the lab’s short watch to inspect its starting ConfigMap. The recovery from expired history is illustrated in this trace.',
    },
  },
  'm08-l02-directions': {
    label: 'Inspect the policy decision',
    scope: 'Follow the networking lab’s HTTP probe from m08-client to the m08 backend on TCP port 80. The client and backend are in kv-lab.',
    model: 'This cluster has NetworkPolicy enforcement. The client’s egress is unrestricted, the backend stays ready, and each probe opens a fresh connection. The diagram shows the effective policy decision. Packet handling varies by network plugin.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Apply the policies', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Policy objects', x: 320, y: 53 },
      client: { kind: 'pod', label: 'm08-client', area: 'lab=m08', x: 112, y: 166 },
      network: { kind: 'control', label: 'Policy enforcement', area: 'Pod network', x: 320, y: 166 },
      backend: { kind: 'pod', label: 'm08 backend', area: 'app=m08 · TCP 80', x: 528, y: 166 },
    },
    events: [
      {
        id: 'establish-http-baseline', title: 'Confirm HTTP works first', from: 'client', to: 'network',
        detail: 'The client reaches the ready backend through its Service. The successful probe gives you a working baseline before any policy change.',
        field: 'HTTP probe from m08-client', before: 'No probe yet', after: 'HTTP_OK',
      },
      {
        id: 'isolate-backend-ingress', title: 'Apply the ingress isolation policy', from: 'cli', to: 'api',
        detail: 'm08-deny selects backend Pods labeled app=m08 and declares Ingress with an empty rule list. Once enforced, those Pods require an explicit ingress allowance for new traffic from the client.',
        field: 'Ingress policy for app=m08', before: 'Unrestricted', after: 'Isolated with no ingress allowance',
      },
      {
        id: 'test-blocked-request', title: 'Test a new connection', from: 'client', to: 'network',
        detail: 'The client can send new traffic, and the backend still appears ready. The backend ingress has no matching allow rule, so this HTTP connection fails.',
        field: 'HTTP probe from m08-client', before: 'HTTP_OK', after: 'HTTP_FAILED',
      },
      {
        id: 'allow-the-client', title: 'Add the narrow ingress allowance', from: 'cli', to: 'api',
        detail: 'm08-allow selects the same backend and allows source Pods labeled lab=m08 in this namespace on TCP port 80. The two policies combine additively, and m08-deny stays in place.',
        field: 'Ingress allowed to TCP port 80', before: 'No lab peers allowed', after: 'Same-namespace Pods with lab=m08',
      },
      {
        id: 'verify-restored-http', title: 'Retry from the original client', from: 'network', to: 'backend',
        detail: 'Once the network enforces the new allowance, m08-client matches the peer selector and reaches the backend on port 80. Its HTTP probe succeeds again.',
        field: 'HTTP probe from m08-client', before: 'HTTP_FAILED', after: 'HTTP_OK',
      },
    ],
    lab: {
      href: '/labs/m08/', label: 'Reproduce all three HTTP results in the NetworkPolicy lab',
      question: 'If the client becomes egress-isolated and no egress rule allows this traffic, which direction now blocks the connection?',
      answer: 'Both directions have to permit the connection. An ingress allowance leaves source egress rules in effect.',
      check: 'Compare the client labels, the two NetworkPolicy objects, and the output of fresh probes from m08-client.',
    },
  },
  'm10-l01-claims': {
    label: 'Inspect the storage handoff',
    scope: 'Replace ledger-1 while its claim data-ledger-1 stays bound. Follow the Pod name, Pod UID, persistent volume, and file across the replacement.',
    model: 'The storage backend is healthy and the original claim is retained. The kubelet can remount the bound volume on an eligible node. The file comes from that volume.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Read and replace', x: 112, y: 53 },
      controller: { kind: 'control', label: 'StatefulSet controller', area: 'Maintains ordinal 1', x: 528, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Pod and claim records', x: 320, y: 53 },
      writer: { kind: 'pod', label: 'ledger-1', area: 'Writer process', x: 528, y: 166 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'Mounts the volume', x: 112, y: 166 },
      volume: { kind: 'storage', label: 'Persistent volume', area: 'Bound to data-ledger-1', x: 320, y: 166 },
    },
    events: [
      {
        id: 'read-original-identities', title: 'Record the Pod and claim', from: 'api', to: 'cli',
        detail: 'Read the UID of ledger-1, the UID of data-ledger-1, and the PV named in the claim. The writer has already recorded a start in /data/starts.',
        field: 'Storage identity for ledger-1', before: 'Unrecorded', after: 'Pod UID, PVC UID, and PV name recorded',
      },
      {
        id: 'delete-only-the-pod', title: 'Delete the Pod and keep the claim', from: 'cli', to: 'api',
        detail: 'Delete only ledger-1. Its containers stop, but the PVC remains bound to its volume. The StatefulSet still wants a Pod at ordinal 1.',
        field: 'Pod ledger-1', before: 'Original Pod exists', after: 'Original Pod removed',
      },
      {
        id: 'recreate-ordinal', title: 'Recreate ordinal 1', from: 'controller', to: 'api',
        detail: 'The controller creates a replacement named ledger-1. Kubernetes assigns a fresh UID to the replacement, and the Pod spec refers to the existing claim for ordinal 1.',
        field: 'ledger-1 metadata.uid', before: 'Original Pod UID', after: 'New Pod UID with the name ledger-1',
      },
      {
        id: 'reuse-bound-claim', title: 'Mount the existing claim', from: 'kubelet', to: 'volume',
        detail: 'On the assigned node, the kubelet and volume plugin prepare the same bound volume and mount it at /data for the replacement. The ordinal continues using its original storage.',
        field: 'PVC used by ledger-1', before: 'data-ledger-1 mounted by the original Pod', after: 'data-ledger-1 mounted by the replacement',
      },
      {
        id: 'read-retained-file', title: 'Read the retained file', from: 'writer', to: 'volume',
        detail: 'The new process appends its hostname to /data/starts. Reading the old line and the new entry confirms that a new process is using the same stored data.',
        field: '/data/starts', before: 'Earlier start recorded', after: 'Earlier start and new start recorded',
      },
    ],
    lab: {
      href: '#practice-replace-one-member-and-inspect-continuity', label: 'Replace ledger-1 and check the evidence',
      question: 'After replacement, does seeing the name ledger-1 prove it is the original Pod?',
      answer: 'The name identifies the ordinal. Compare the UID to identify the Pod object, then compare the PVC UID and PV name to verify storage continuity.',
      check: 'Save the Pod UID and volume binding, replace only ledger-1, and compare both with the file read from the replacement.',
    },
  },
  'm16-l03-operator-repair-gc': {
    label: 'Inspect the child repair',
    scope: 'Delete the generated ConfigMap m16 while its WebApp stays present. Run one pass of the lab’s polling reconciler and inspect the repair.',
    model: 'This replay follows the teaching script with an unchanged WebApp spec. The repair is a reconcile pass against current API state. Kubernetes garbage collection is a separate path when an owner is deleted.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Delete only the child', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Current object state', x: 320, y: 53 },
      config: { kind: 'object', label: 'ConfigMap m16', area: 'Generated page data', x: 112, y: 166 },
      reconciler: { kind: 'control', label: 'WebApp reconciler', area: 'Python polling script', x: 320, y: 166 },
      parent: { kind: 'object', label: 'WebApp m16', area: 'Desired page and replicas', x: 528, y: 53 },
      deployment: { kind: 'object', label: 'Deployment m16', area: 'Surviving child', x: 528, y: 166 },
    },
    events: [
      {
        id: 'delete-configmap', title: 'Delete only the generated ConfigMap', from: 'cli', to: 'api',
        detail: 'The ConfigMap disappears. The Deployment and WebApp still exist, and the WebApp still declares the page the reconciler should generate.',
        field: 'Generated ConfigMap m16', before: 'Present', after: 'Absent',
      },
      {
        id: 'read-current-parent', title: 'Read the current WebApp and its UID', from: 'api', to: 'reconciler',
        detail: 'On the next pass, the script reads WebApp m16. It uses the message for the desired ConfigMap and the current WebApp UID for the owner reference.',
        field: 'WebApp m16 desired page', before: 'Declared in spec.message', after: 'Desired ConfigMap prepared from the same spec',
      },
      {
        id: 'check-child-absence', title: 'Check whether the child name is in use', from: 'reconciler', to: 'api',
        detail: 'The script checks whether a ConfigMap named m16 exists. An absent child can be created. An existing object owned by a different UID would stop this repair.',
        field: 'Lookup for ConfigMap m16', before: 'Ownership or absence unknown', after: 'Absent, so creation can proceed',
      },
      {
        id: 'restore-owned-configmap', title: 'Recreate the owned ConfigMap', from: 'reconciler', to: 'config',
        detail: 'The script applies the page through the API. The new ConfigMap has the same name but receives a new UID. Its owner reference points to the current WebApp.',
        field: 'ConfigMap m16', before: 'Absent', after: 'New UID, original WebApp owner UID',
      },
      {
        id: 'preserve-existing-deployment', title: 'Keep the existing Deployment', from: 'reconciler', to: 'deployment',
        detail: 'The script verifies the Deployment’s owner UID and reapplies the same desired fields. The Deployment object keeps its UID.',
        field: 'Deployment m16 metadata.uid', before: 'Original Deployment UID', after: 'Same Deployment UID',
      },
    ],
    lab: {
      href: '/labs/m16/', label: 'Delete and repair the generated child in the operator lab',
      question: 'If another object already uses the ConfigMap name, can the script take it over just because the name matches?',
      answer: 'The script checks the controlling owner’s UID. A mismatched UID stops the apply for that child.',
      check: 'After the reconcile pass, compare the generated ConfigMap owner UID with the WebApp UID and verify the Deployment’s ready replica count.',
    },
  },
  'm05-l03-probes': {
    label: 'Inspect what each probe changes',
    scope: 'Follow one web Pod through startup, a temporary readiness failure, and a separate liveness failure. Its Service has a second healthy backend.',
    model: 'The startup probe is from the lesson example. The lab uses separate readiness and liveness checks. Probe intervals and delays between API updates are compressed.',
    actors: {
      web: { kind: 'pod', label: 'Web container', area: 'One Pod', x: 112, y: 166 },
      api: { kind: 'control', label: 'API server', area: 'Pod conditions', x: 320, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'Worker node', x: 112, y: 53 },
      endpoints: { kind: 'control', label: 'EndpointSlice controller', area: 'Service backends', x: 528, y: 53 },
      runtime: { kind: 'control', label: 'Container runtime', area: 'Worker node', x: 320, y: 166 },
    },
    events: [
      {
        id: 'finish-startup', title: 'Startup succeeds', from: 'kubelet', to: 'web',
        detail: 'The kubelet has been running only the configured startup probe. After it passes, the kubelet can run readiness and liveness checks on their own schedules. Readiness soon passes and the Pod starts receiving traffic.',
        field: 'Readiness and liveness checks', before: 'Waiting for the startup probe', after: 'Both can run',
      },
      {
        id: 'report-unready', title: 'Report the readiness failure', from: 'kubelet', to: 'api',
        detail: 'The readiness check reaches its failure threshold. The liveness check still passes, so the web process keeps running. The kubelet reports the Pod as unready.',
        field: 'Pod Ready / container restart count', before: 'True / 0', after: 'False / 0',
      },
      {
        id: 'exclude-unready-backend', title: 'Exclude the unready backend', from: 'api', to: 'endpoints',
        detail: 'The EndpointSlice controller observes the Pod condition and updates its endpoint. As that update reaches the forwarding layer, ordinary new connections go to the healthy backend.',
        field: 'This endpoint’s ready condition', before: 'true', after: 'false',
      },
      {
        id: 'readiness-recovers', title: 'Readiness recovers', from: 'kubelet', to: 'api',
        detail: 'A later check succeeds. The same container can serve requests again once the updated Pod and endpoint conditions propagate.',
        field: 'Pod Ready / container restart count', before: 'False / 0', after: 'True / 0',
      },
      {
        id: 'restart-container', title: 'Restart the web container', from: 'kubelet', to: 'runtime',
        detail: 'Later, the liveness check reaches its own failure threshold. The kubelet asks the runtime to stop the container and restarts it under the Pod’s Always restart policy. The startup check runs again for the new container instance.',
        field: 'Pod UID / container restart count', before: 'Same Pod UID / 0', after: 'Same Pod UID / 1',
      },
    ],
    lab: {
      href: '/labs/m05/', label: 'Verify readiness in the probe and rollout lab',
      question: 'If a dependency goes offline but your web process can recover on its own, which check should usually fail?',
      answer: 'Readiness can take the Pod out of ordinary Service traffic while the dependency recovers. Repeated liveness failures restart the container, which may accomplish nothing during a dependency outage.',
      check: 'Record the Pod UID and restart count before removing its readiness file. Compare those fields with the Pod Ready and EndpointSlice ready conditions after the failure.',
    },
  },
  'm06-l02-dns': {
    label: 'Inspect the DNS lookup',
    scope: 'A client in kv-lab looks up the short Service name m06. Follow the DNS answer, then retry the request after the Service selector stops matching.',
    model: 'Uses the lab’s names and an illustrative IPv4 ClusterIP. The Pod uses the standard cluster DNS search list. DNS caching and packet forwarding implementation details are omitted.',
    actors: {
      dns: { kind: 'control', label: 'CoreDNS', area: 'Cluster DNS', x: 528, y: 53 },
      resolver: { kind: 'control', label: 'Pod resolver', area: 'DNS search list', x: 320, y: 53 },
      app: { kind: 'pod', label: 'Client process', area: 'Pod in kv-lab', x: 112, y: 53 },
      service: { kind: 'service', label: 'Service m06', area: 'API object', x: 528, y: 166 },
      routing: { kind: 'service', label: 'Service forwarding', area: '10.96.0.42:80', x: 320, y: 166 },
      backend: { kind: 'pod', label: 'Ready web Pods', area: 'Deployment m06', x: 112, y: 166 },
    },
    events: [
      {
        id: 'expand-service-name', title: 'Expand the short Service name', from: 'resolver', to: 'dns',
        detail: 'The client asks for m06. Its resolver tries the namespace search suffix kv-lab.svc.cluster.local and sends the resulting DNS query to CoreDNS.',
        field: 'Name being looked up', before: 'm06', after: 'm06.kv-lab.svc.cluster.local.',
      },
      {
        id: 'return-cluster-ip', title: 'Return the Service IP', from: 'dns', to: 'resolver',
        detail: 'CoreDNS uses Service data it watches through the API. For this ClusterIP Service, the IPv4 DNS answer contains the Service IP. A separate forwarding decision will select a Pod.',
        field: 'DNS A record answer', before: 'Waiting for the reply', after: '10.96.0.42',
      },
      {
        id: 'connect-to-service-ip', title: 'Connect to the returned address', from: 'app', to: 'routing',
        detail: 'The resolver hands the IP back to the client process. The client opens a TCP connection to that address on port 80.',
        field: 'TCP destination', before: 'No connection yet', after: '10.96.0.42:80',
      },
      {
        id: 'connect-via-service', title: 'Reach a web Pod through the Service', from: 'routing', to: 'backend',
        detail: 'The forwarding layer sends the connection to one eligible endpoint, where the web server returns HTTP 200.',
        field: 'HTTP request', before: 'Connection to the Service IP', after: '200 OK from a matching Pod',
      },
      {
        id: 'selector-stops-matching', title: 'Change the selector without changing the IP', from: 'service', to: 'routing',
        detail: 'Someone changes the Service selector to a label the two web Pods lack. After the EndpointSlice update propagates, forwarding has no matching backends. The Service keeps its name and ClusterIP.',
        field: 'Eligible Service backends', before: '2', after: '0',
      },
      {
        id: 'resolve-without-backends', title: 'Resolve the name with zero backends', from: 'dns', to: 'resolver',
        detail: 'DNS still returns the Service IP in this setup. The client’s new connection fails because there is no eligible endpoint. Successful DNS tells you only that the name resolved.',
        field: 'DNS answer / eligible backends', before: '10.96.0.42 / 2', after: '10.96.0.42 / 0',
      },
    ],
    lab: {
      href: '/labs/m06/', label: 'Compare DNS and HTTP in the Service lab',
      question: 'When nslookup returns the expected Service IP but HTTP fails, what should you check next?',
      answer: 'Check the Service port and target port, then compare its selector with the Pod labels and read its EndpointSlices for eligible addresses.',
      check: 'Run nslookup and an HTTP request from the same client Pod before and after repairing the selector.',
    },
  },
  'm10-l03-termination': {
    label: 'Inspect the shutdown',
    scope: 'Delete one web Pod behind a Service with another healthy backend. Follow endpoint changes in the control plane and shutdown on the worker node.',
    model: 'The diagram shows one possible order. Endpoint updates and kubelet shutdown run concurrently. No change to an EndpointSlice closes an established connection by itself.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Pod object', x: 320, y: 53 },
      endpoints: { kind: 'control', label: 'EndpointSlice controller', area: 'Service backends', x: 528, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'Worker node', x: 112, y: 166 },
      runtime: { kind: 'control', label: 'Container runtime', area: 'Worker node', x: 320, y: 166 },
      process: { kind: 'pod', label: 'Web process', area: 'Departing Pod', x: 528, y: 166 },
    },
    events: [
      {
        id: 'request-pod-deletion', title: 'Start the termination grace period', from: 'cli', to: 'api',
        detail: 'The API server accepts the deletion and records the grace period and deletion timestamp. The Pod stays visible while its containers wind down.',
        field: 'Pod metadata.deletionTimestamp', before: 'Unset', after: 'Set to the deletion deadline',
      },
      {
        id: 'run-prestop-hook', title: 'Run the preStop hook', from: 'kubelet', to: 'runtime',
        detail: 'The kubelet sees the terminating Pod and runs its configured preStop hook. The hook spends part of the Pod’s existing grace period.',
        field: 'Local shutdown', before: 'Web process running', after: 'Hook running within the grace period',
      },
      {
        id: 'mark-terminating-endpoint', title: 'Mark the endpoint as terminating', from: 'api', to: 'endpoints',
        detail: 'Independently, the EndpointSlice controller sees the deletion. This endpoint can still be listed with serving=true while its readiness for ordinary routing is false. New connections can use the other healthy backend once the forwarding layer sees the change.',
        field: 'EndpointSlice conditions', before: 'ready=true, terminating=false', after: 'ready=false, terminating=true',
      },
      {
        id: 'signal-web-process', title: 'Send the stop signal after the hook', from: 'runtime', to: 'process',
        detail: 'Once the hook finishes, the runtime signals the container’s main process. The signal can come from the image configuration. An application that handles it can finish requests within the remaining time.',
        field: 'Web process', before: 'Running during the hook', after: 'Handling the stop signal',
      },
      {
        id: 'finish-pod-shutdown', title: 'The web process exits within the grace period', from: 'process', to: 'runtime',
        detail: 'The web process finishes and exits. If processes outlast the grace period, the runtime forcibly stops them. The API object and its endpoint are then removed as cleanup completes.',
        field: 'Container process', before: 'Shutting down', after: 'Exited before forced termination',
      },
    ],
    lab: {
      href: '#practice-watch-the-endpoint-while-the-pod-exits', label: 'Watch an endpoint during a real shutdown',
      question: 'Does preStop receive its own full timeout before the Pod’s grace period begins?',
      answer: 'The countdown is already running when the hook starts. Time spent in preStop reduces the time left for the application to handle its stop signal.',
      check: 'Watch ready and terminating on the EndpointSlice while deleting the Pod. Compare the endpoint update with the time at which the Pod disappears.',
    },
  },
  'm11-l01-authorization': {
    label: 'Inspect the permission check',
    scope: 'A reporting app can list Pods in kv-lab. Follow that decision, then change the API verb to delete and see why the same identity gets a different answer.',
    model: 'Uses the permissions lab’s ServiceAccount and RoleBinding. Only this binding grants Pod permissions to the identity in this example. The lab uses impersonation to check permissions without reading a token.',
    actors: {
      reader: { kind: 'pod', label: 'Pod reader', area: 'm11-reader identity', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Request attributes', x: 320, y: 53 },
      rbac: { kind: 'control', label: 'RBAC authorizer', area: 'Permission check', x: 528, y: 53 },
      binding: { kind: 'object', label: 'RoleBinding', area: 'Namespace kv-lab', x: 528, y: 166 },
      role: { kind: 'object', label: 'Role', area: 'Rules for pods', x: 320, y: 166 },
    },
    events: [
      {
        id: 'identify-pod-reader', title: 'Identify the Pod reader', from: 'reader', to: 'api',
        detail: 'The API server has established that the caller is system:serviceaccount:kv-lab:m11-reader. It passes that identity and the request attributes to authorization.',
        field: 'Request attributes', before: 'An authenticated caller', after: 'list · pods · kv-lab',
      },
      {
        id: 'find-role-binding', title: 'Find a binding for this caller', from: 'rbac', to: 'binding',
        detail: 'For this namespaced request, RBAC finds a RoleBinding in kv-lab whose subject matches the ServiceAccount. The binding points to the Role named m11-reader.',
        field: 'Source of the permission', before: 'ServiceAccount m11-reader', after: 'RoleBinding m11-reader → Role m11-reader',
      },
      {
        id: 'match-list-rule', title: 'Match the list rule', from: 'binding', to: 'role',
        detail: 'The referenced Role covers the core API resource pods and includes the list verb. The API server can return the Pod list for kv-lab.',
        field: 'Authorization for list pods', before: 'Checking API group, resource, and verb', after: 'Allowed by get, list, watch on pods',
      },
      {
        id: 'compare-delete-verb', title: 'Try the delete verb', from: 'api', to: 'rbac',
        detail: 'A second request asks to delete one named Pod in the same namespace. The Role still matches the resource, but none of its verbs grants deletion.',
        field: 'Verb checked against the Role', before: 'list → rule matches', after: 'delete → no matching grant',
      },
      {
        id: 'reject-delete', title: 'Reject the delete request', from: 'api', to: 'reader',
        detail: 'No applicable authorization rule allows this request. The API server returns Forbidden and leaves the Pod in place.',
        field: 'HTTP result for the same identity', before: 'List Pods → 200 OK', after: 'Delete Pod → 403 Forbidden',
      },
    ],
    lab: {
      href: '/labs/m11/', label: 'Check the reader’s permissions in kind',
      question: 'If another RoleBinding grants this ServiceAccount delete on Pods in kv-lab, will the reader Role still keep it from deleting them?',
      answer: 'RBAC permissions add together. The second binding grants delete in kv-lab. Leaving delete out of the reader Role does not cancel another grant.',
      check: 'Run kubectl auth can-i for both list pods and delete pods with the same impersonated identity and namespace.',
    },
  },
  'm21-l01-claim': {
    label: 'Inspect the allocation',
    scope: 'A model Pod asks for a GPU with at least 40 GB. Follow the request from the driver’s list of devices to the running container.',
    model: 'Uses the names from the lab, which runs the Kubernetes example driver with pretend GPUs. A real driver publishes more attributes. The node and the GPU that are chosen can vary.',
    actors: {
      driver: { kind: 'control', label: 'GPU driver', area: 'kv-lab-worker', x: 112, y: 53 },
      slice: { kind: 'object', label: 'ResourceSlice', area: 'Two GPUs, 80Gi each', x: 320, y: 53 },
      scheduler: { kind: 'control', label: 'Scheduler', area: 'Control plane', x: 528, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'kv-lab-worker', x: 112, y: 166 },
      claim: { kind: 'object', label: 'ResourceClaim', area: 'At least 40Gi', x: 320, y: 166 },
      pod: { kind: 'pod', label: 'm21-model', area: 'Refers to the claim', x: 528, y: 166 },
    },
    events: [
      {
        id: 'publish-slice', title: 'Publish the devices of the node', from: 'driver', to: 'slice',
        detail: 'The driver runs on every GPU node. It writes a ResourceSlice that lists each device with its attributes and capacity.',
        field: 'Devices known on kv-lab-worker', before: 'None', after: 'gpu-0 and gpu-1, 80Gi each',
      },
      {
        id: 'create-claim', title: 'Create a claim for the Pod', from: 'pod', to: 'claim',
        detail: 'The Pod names a ResourceClaimTemplate. A controller makes a ResourceClaim from it that belongs to this Pod.',
        field: 'State of the claim', before: 'Does not exist', after: 'pending',
      },
      {
        id: 'match-devices', title: 'Look for a device that fits', from: 'scheduler', to: 'slice',
        detail: 'The claim carries an expression that a device has to pass. The scheduler checks it against the devices on each node.',
        field: 'Memory of gpu-0', before: 'Wanted: at least 40Gi', after: '80Gi, so it fits',
      },
      {
        id: 'allocate', title: 'Write the choice into the claim', from: 'scheduler', to: 'claim',
        detail: 'The scheduler chooses the node and the device in one step. The claim now names the device and the Pod it is reserved for.',
        field: 'State of the claim', before: 'pending', after: 'allocated, reserved',
      },
      {
        id: 'prepare-device', title: 'Prepare the device', from: 'kubelet', to: 'driver',
        detail: 'Before the container starts, the kubelet asks the driver to prepare the allocated device. The driver tells the container runtime what to hand to the container.',
        field: 'What the container will see', before: 'No device', after: 'The one allocated GPU',
      },
      {
        id: 'start-model', title: 'Start the container', from: 'kubelet', to: 'pod',
        detail: 'The container starts with that device only. The other GPU of the node stays free for another claim.',
        field: 'Pod phase', before: 'Pending', after: 'Running',
      },
    ],
    lab: {
      href: '/labs/m21-gpu/', label: 'Fix a request that no GPU can meet',
      question: 'A claim asks for 160Gi, and every GPU has 80Gi. Will the Pod start when another Pod gives its GPU back?',
      answer: 'It will not. No device in the cluster passes the expression in the claim, used or free. Either the request or the hardware has to change.',
      check: 'Compare the expression in the claim with the capacity in kubectl get resourceslices -o yaml.',
    },
  },
  'm21-l02-picker': {
    label: 'Inspect the choice of a server',
    scope: 'Two model servers run the same model. One is writing a long story and has more work waiting. Follow a short question that arrives now.',
    model: 'Illustrative numbers. Which signals a picker uses, and how much weight they get, depends on the picker and its settings.',
    actors: {
      client: { kind: 'actor', label: 'Client', area: 'Short question', x: 112, y: 53 },
      gateway: { kind: 'service', label: 'Gateway', area: 'Route to an InferencePool', x: 320, y: 53 },
      picker: { kind: 'control', label: 'Endpoint picker', area: 'Reads the metrics', x: 528, y: 53 },
      busy: { kind: 'pod', label: 'Model server 1', area: 'Writing a long story', x: 320, y: 166 },
      free: { kind: 'pod', label: 'Model server 2', area: 'Nothing to do', x: 528, y: 166 },
    },
    events: [
      {
        id: 'send-prompt', title: 'Send the question', from: 'client', to: 'gateway',
        detail: 'The request asks for a short answer. The matching HTTPRoute points to an InferencePool instead of a Service.',
        field: 'Backend of the route', before: 'Service would pick any ready Pod', after: 'InferencePool with an endpoint picker',
      },
      {
        id: 'ask-picker', title: 'Ask for a server', from: 'gateway', to: 'picker',
        detail: 'The gateway holds the request for a moment and passes its details to the endpoint picker of the pool.',
        field: 'Chosen server', before: 'Not known', after: 'The picker decides',
      },
      {
        id: 'read-busy', title: 'Look at the busy server', from: 'picker', to: 'busy',
        detail: 'Model servers publish metrics. This one runs a long request, and more requests wait behind it.',
        field: 'Requests waiting at server 1', before: 'Unknown', after: '2',
      },
      {
        id: 'read-free', title: 'Look at the free server', from: 'picker', to: 'free',
        detail: 'The second server has the same model and an empty queue. The short question can start at once here.',
        field: 'Requests waiting at server 2', before: 'Unknown', after: '0',
      },
      {
        id: 'forward', title: 'Send the question to server 2', from: 'gateway', to: 'free',
        detail: 'The gateway forwards the request to the Pod that the picker named, and streams the answer back.',
        field: 'Time until the answer starts', before: 'After two other requests', after: 'Right away',
      },
    ],
    lab: {
      href: '/labs/m21-models/', label: 'See a short question wait behind a long one',
      question: 'Both servers have an empty queue, and one of them has just answered a prompt with the same long introduction. Which one should get the next prompt?',
      answer: 'The one that has seen the introduction. It may still have that part in its cache, so it can skip reading it again. Pickers can take this into account.',
      check: 'Read vllm:num_requests_waiting on both Pods while a long request is running.',
    },
  },
  'm21-l03-gang': {
    label: 'Inspect how the job is let in',
    scope: 'A training job needs four GPUs, and two are free. Kueue decides when it may start. Follow the job from its creation to its first Pod.',
    model: 'One GPU per Pod, one queue and one kind of GPU. Kueue is an add-on that you install. Its objects are simplified here.',
    actors: {
      user: { kind: 'actor', label: 'You', area: 'Create the job', x: 112, y: 53 },
      job: { kind: 'object', label: 'Training job', area: '4 Pods, 1 GPU each', x: 320, y: 53 },
      kueue: { kind: 'control', label: 'Kueue', area: 'Checks the quota', x: 528, y: 53 },
      other: { kind: 'pod', label: 'Another job', area: 'Uses 2 GPUs', x: 528, y: 166 },
      pods: { kind: 'pod', label: 'Training Pods', area: 'All four', x: 320, y: 166 },
    },
    events: [
      {
        id: 'create-job', title: 'Create the job for a queue', from: 'user', to: 'job',
        detail: 'The job has a label that names its queue. Kueue keeps it suspended, so the Job controller creates no Pods yet.',
        field: 'spec.suspend of the job', before: 'Not created', after: 'true',
      },
      {
        id: 'check-quota', title: 'Compare the need with the quota', from: 'kueue', to: 'job',
        detail: 'Kueue looks at the job as a whole. It needs four GPUs, and the queue has two left.',
        field: 'Free quota', before: '4 GPUs needed', after: '2 GPUs free, so it waits',
      },
      {
        id: 'free-quota', title: 'Another job ends', from: 'other', to: 'kueue',
        detail: 'Its two GPUs go back to the quota. Kueue looks at the waiting jobs again.',
        field: 'Free quota', before: '2 GPUs', after: '4 GPUs',
      },
      {
        id: 'admit-job', title: 'Let the whole job in', from: 'kueue', to: 'job',
        detail: 'The quota has room for all four Pods, so Kueue reserves it and lifts the suspension.',
        field: 'spec.suspend of the job', before: 'true', after: 'false',
      },
      {
        id: 'create-pods', title: 'Create the Pods', from: 'job', to: 'pods',
        detail: 'Now the Job controller creates all four Pods, and the scheduler places them. The quota counted GPUs. It did not check that each Pod fits on a node.',
        field: 'Training Pods', before: '0', after: '4',
      },
    ],
    lab: {
      href: '#check-what-the-queue-does-not-check', label: 'Know what the queue does not check',
      question: 'The quota has four free GPUs. Can the job still end up with only three running Pods?',
      answer: 'It can. A quota is a sum. If the last GPU is on a node without enough memory, the fourth Pod stays pending. Gang scheduling in the scheduler covers that part.',
      check: 'Compare the Pods of the job with its parallelism, and read the scheduling events of any Pod that waits.',
    },
  },
  'm22-l01-notready': {
    label: 'Inspect the signs a node gives',
    scope: 'The kubelet on kv-lab-worker2 stops. A Deployment has two Pods, one of them on that node. Follow what the control plane notices, and when.',
    model: 'Default times of Kubernetes. The five minutes come from a toleration that Kubernetes adds to every Pod, and a Pod can change it.',
    actors: {
      kubelet: { kind: 'control', label: 'kubelet', area: 'kv-lab-worker2', x: 112, y: 53 },
      lease: { kind: 'object', label: 'Lease', area: 'One for each node', x: 320, y: 53 },
      nodes: { kind: 'control', label: 'Node controller', area: 'Control plane', x: 528, y: 53 },
      old: { kind: 'pod', label: 'web Pod', area: 'kv-lab-worker2', x: 112, y: 166 },
      node: { kind: 'object', label: 'Node object', area: 'kv-lab-worker2', x: 320, y: 166 },
      new: { kind: 'pod', label: 'New web Pod', area: 'kv-lab-worker', x: 528, y: 166 },
    },
    events: [
      {
        id: 'last-renewal', title: 'Renew the Lease for the last time', from: 'kubelet', to: 'lease',
        detail: 'A healthy kubelet renews its Lease every 10 seconds. This is its sign of life. Then the kubelet stops.',
        field: 'Age of the last renewal', before: 'Never more than about 10 s', after: 'Keeps growing',
      },
      {
        id: 'still-running', title: 'The container goes on', from: 'kubelet', to: 'old',
        detail: 'The container runtime does not depend on the kubelet. The app still runs, but nobody runs its probes or restarts it.',
        field: 'Process of the app', before: 'Running', after: 'Still running, not looked after',
      },
      {
        id: 'miss-heartbeat', title: 'Notice the silence', from: 'nodes', to: 'lease',
        detail: 'The node controller waits for 50 seconds without news. A short network problem should not move Pods around.',
        field: 'Time without a heartbeat', before: '0 s', after: '50 s',
      },
      {
        id: 'mark-unknown', title: 'Mark the node', from: 'nodes', to: 'node',
        detail: 'The Ready condition becomes Unknown, which kubectl shows as NotReady. A taint keeps new Pods away. Pods on the node are marked not ready, so Services stop sending to them.',
        field: 'Ready condition', before: 'True', after: 'Unknown: Kubelet stopped posting node status',
      },
      {
        id: 'evict', title: 'Give up on the Pods', from: 'nodes', to: 'old',
        detail: 'After five more minutes, the Pods on the node are deleted in the API. The node cannot confirm it, so they stay Terminating until it is back.',
        field: 'web Pod in the API', before: 'Running, not ready', after: 'Terminating',
      },
      {
        id: 'replace', title: 'Run a replacement', from: 'nodes', to: 'new',
        detail: 'The Deployment is one Pod short, so its controller creates another one, and the scheduler places it on a healthy node.',
        field: 'Ready web Pods', before: '1 of 2', after: '2 of 2',
      },
    ],
    lab: {
      href: '/labs/m22-node/', label: 'Bring a silent node back',
      question: 'You find the cause after two minutes and start the kubelet again. How many Pods have to be replaced?',
      answer: 'None. The five minutes are not over, and the containers never stopped. The Pods are reported ready again and get requests.',
      check: 'Compare the age and the restart count of the Pod on that node before and after the repair.',
    },
  },
  'm22-l02-record': {
    label: 'Inspect one line of the audit log',
    scope: 'The app m22-report reads the Secret m22-payroll. Follow what the API server learns about the request and what ends up in the log.',
    model: 'Uses the policy and the names from the lab. Field names are those of the audit.k8s.io/v1 event.',
    actors: {
      app: { kind: 'pod', label: 'm22-report', area: 'Pod in kv-lab', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      policy: { kind: 'object', label: 'Audit policy', area: 'File on the node', x: 528, y: 53 },
      secret: { kind: 'object', label: 'Secret m22-payroll', area: 'Namespace kv-lab', x: 320, y: 166 },
      log: { kind: 'storage', label: 'Audit log', area: 'One JSON object per line', x: 528, y: 166 },
    },
    events: [
      {
        id: 'send-request', title: 'Send the request', from: 'app', to: 'api',
        detail: 'The Pod sends the token of its ServiceAccount along. That is how the API server knows who is asking.',
        field: 'user.username', before: 'Not known', after: 'system:serviceaccount:kv-lab:m22-report',
      },
      {
        id: 'match-rule', title: 'Find the rule', from: 'api', to: 'policy',
        detail: 'Rules are read from top to bottom, and the first match decides. The rule for Secrets in kv-lab is at the top.',
        field: 'level', before: 'Not decided', after: 'Metadata',
      },
      {
        id: 'read-secret', title: 'Do what was asked', from: 'api', to: 'secret',
        detail: 'RBAC allows the read, so the API server gets the Secret. A refused request would be recorded as well.',
        field: 'objectRef', before: 'Not known', after: 'secrets, m22-payroll',
      },
      {
        id: 'answer', title: 'Answer', from: 'api', to: 'app',
        detail: 'The app gets the Secret. It cannot tell whether the request was recorded.',
        field: 'responseStatus.code', before: 'Not known', after: '200',
      },
      {
        id: 'write-line', title: 'Write the line', from: 'api', to: 'log',
        detail: 'The line holds the caller, the object, the time and the result. At the level Metadata, the content of the Secret is not in it.',
        field: 'Lines about m22-payroll', before: 'n', after: 'n + 1',
      },
    ],
    lab: {
      href: '/labs/m22-audit/', label: 'Find out who reads a Secret',
      question: 'You remove the app’s permission, but the app keeps trying. What will the audit log show?',
      answer: 'It still shows one line per try, now with the code 403. Refused requests are recorded too, and a sudden row of them is worth a look.',
      check: 'Run bash who.sh with the time of your change, and compare the answers before and after.',
    },
  },
  'm22-l03-sign': {
    label: 'Inspect what a signature proves',
    scope: 'A build system pushes an image and signs it. Then a Pod asks for that image in a cluster that checks signatures.',
    model: 'Shows signing with an identity, as cosign does it. The check needs an admission controller that you install. The digests are shortened examples.',
    actors: {
      ci: { kind: 'actor', label: 'Build system', area: 'release.yml', x: 112, y: 53 },
      registry: { kind: 'storage', label: 'Registry', area: 'shop/api', x: 320, y: 53 },
      signature: { kind: 'object', label: 'Signature', area: 'Next to the image', x: 528, y: 53 },
      pod: { kind: 'pod', label: 'New Pod', area: 'Wants shop/api', x: 112, y: 166 },
      check: { kind: 'control', label: 'Admission check', area: 'In the cluster', x: 320, y: 166 },
    },
    events: [
      {
        id: 'push', title: 'Push the image', from: 'ci', to: 'registry',
        detail: 'The digest is calculated from the content. The tag 1.4 is only a name that points to it, and it can be moved.',
        field: 'Digest behind tag 1.4', before: 'None', after: 'sha256:4f1c…',
      },
      {
        id: 'sign', title: 'Sign the digest', from: 'ci', to: 'signature',
        detail: 'The signature covers the digest, not the tag. It also says which identity signed.',
        field: 'Signed by', before: 'Nobody', after: 'The release workflow',
      },
      {
        id: 'ask', title: 'Ask for the image', from: 'pod', to: 'check',
        detail: 'Before the Pod is stored, the API server asks the admission check.',
        field: 'Pod', before: 'Not stored', after: 'Waits for the check',
      },
      {
        id: 'verify', title: 'Compare digest and identity', from: 'check', to: 'signature',
        detail: 'Both have to be right: a signature for exactly this digest, and from the identity in the policy. A valid signature from someone else does not count.',
        field: 'Result', before: 'Not known', after: 'Digest and identity match',
      },
      {
        id: 'admit', title: 'Let the Pod in', from: 'check', to: 'pod',
        detail: 'The Pod is stored with the digest in place of the tag, if the check is set up to do so. The node then pulls exactly what was checked.',
        field: 'Image in the Pod', before: 'shop/api:1.4', after: 'shop/api@sha256:4f1c…',
      },
    ],
    lab: {
      href: '#know-what-a-signature-says', label: 'Know what a signature says',
      question: 'The image has a valid signature from your release workflow. Can it still contain a known security problem?',
      answer: 'It can. A signature says who built the image and that nobody has changed it. It says nothing about the quality of what is inside. That is what a scan is for.',
      check: 'Scan the same digest that you verified, and compare the two results.',
    },
  },
  'm13-l02-hpa-loop': {
    label: 'Inspect the scale-down decision',
    scope: 'Traffic has dropped and the HPA has fresh metrics, but the Deployment still wants six replicas. Follow the latest calculation and the recent recommendation that keeps the count up.',
    model: 'Illustrative CPU values and compressed time. All Pods are ready and have complete metrics and equal requests. The lesson configures a 300-second scale-down stabilization window. This example assumes scale-down rate policies permit the final change.',
    actors: {
      metrics: { kind: 'object', label: 'Resource metrics', area: 'CPU utilization', x: 112, y: 53 },
      hpa: { kind: 'control', label: 'HPA controller', area: 'Target CPU 60%', x: 320, y: 53 },
      recommendations: { kind: 'object', label: 'Recommendations', area: 'Last 300 seconds', x: 528, y: 53 },
      scale: { kind: 'object', label: 'Deployment scale', area: 'Desired replicas', x: 320, y: 166 },
      pods: { kind: 'pod', label: 'API replicas', area: 'Observed replicas', x: 528, y: 166 },
    },
    events: [
      {
        id: 'read-lower-usage', title: 'Observe lower CPU usage', from: 'metrics', to: 'hpa',
        detail: 'The busy period left a recent recommendation of six replicas. The six replicas are now ready and traffic has fallen. In this example, each now uses 40m against a request of 200m.',
        field: 'Latest utilization and configured target', before: '60% observed / 60% target', after: '20% observed / 60% target',
      },
      {
        id: 'calculate-two-replicas', title: 'Calculate a lower recommendation', from: 'hpa', to: 'recommendations',
        detail: 'With the example’s complete metrics, six current replicas multiplied by 20% divided by 60% gives a recommendation of two. That is also the configured lower bound.',
        field: 'Replica recommendation from the latest metric', before: '6 Pods', after: '2 Pods',
      },
      {
        id: 'retain-higher-recommendation', title: 'Keep the higher recent recommendation', from: 'recommendations', to: 'hpa',
        detail: 'For a scale-down, the controller uses the highest recommendation that is still inside the stabilization window. Six is still in that window, so the Deployment keeps its desired count.',
        field: 'Recommendations in the stabilization window', before: '6 Pods, 2 Pods', after: '6 Pods selected',
      },
      {
        id: 'lower-desired-count', title: 'Lower the desired count after the window', from: 'hpa', to: 'scale',
        detail: 'Low utilization persists. Once the higher recommendation ages out and the scaling policies allow the change, the HPA writes two replicas through the Deployment’s scale subresource.',
        field: 'Deployment desired replicas', before: '6', after: '2',
      },
      {
        id: 'observe-fewer-pods', title: 'Observe the Deployment converge', from: 'scale', to: 'pods',
        detail: 'The Deployment and ReplicaSet controllers act on the new count. The four extra Pods terminate. Watching the workload shows when the new count is reached.',
        field: 'Replicas still running', before: '6 while cleanup starts', after: '2 after cleanup finishes',
      },
    ],
    lab: {
      href: '#practice-watch-all-checkpoints-not-just-the-desired-count', label: 'Compare HPA conditions and Deployment replicas',
      question: 'If CPU has been below target for one minute, does a five-minute stabilization window have to allow scale-down yet?',
      answer: 'A higher recommendation can still be inside the window. The controller considers the recent recommendation history when deciding how far to scale down.',
      check: 'With a working Metrics API, watch the current CPU metric, the HPA’s desired count, and the Deployment’s actual count as load falls.',
    },
  },
  'm14-l03-finalizer-hold': {
    label: 'Inspect the pending deletion',
    scope: 'Delete the lab ConfigMap while it has a teaching finalizer. Follow the API response, inspect the remaining object, and see when it disappears.',
    model: 'The lab’s finalizer is a marker with no controller or external cleanup behind it. A production controller normally verifies the cleanup associated with its own finalizer before removing that key.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'API client', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Deletion protocol', x: 320, y: 53 },
      config: { kind: 'object', label: 'ConfigMap m14', area: 'Stored object', x: 528, y: 53 },
      operator: { kind: 'control', label: 'Lab operator', area: 'Releases teaching key', x: 320, y: 166 },
    },
    events: [
      {
        id: 'request-deletion', title: 'Request deletion with the key present', from: 'cli', to: 'api',
        detail: 'The lab operator sends a DELETE request. The API server accepts the request and sets metadata.deletionTimestamp. The finalizer still gates removal.',
        field: 'Delete request', before: 'Sent to the API server', after: 'Accepted, finalizer still present',
      },
      {
        id: 'read-pending-deletion', title: 'The ConfigMap is still visible', from: 'api', to: 'config',
        detail: 'kubectl get still returns the ConfigMap. Its deletion timestamp records the pending deletion, and metadata.finalizers shows which key is holding it.',
        field: 'ConfigMap state', before: 'No deletion timestamp, finalizer present', after: 'Deletion timestamp set, finalizer still present',
      },
      {
        id: 'release-verified-lab-marker', title: 'Remove the verified teaching marker', from: 'operator', to: 'api',
        detail: 'In the lab, the operator can safely remove this one key because the marker owns no external resources. A real controller would verify its own cleanup first.',
        field: 'Deletion gate', before: 'labs.kv.example/hold', after: 'No remaining finalizer blocks removal',
      },
      {
        id: 'confirm-object-disappears', title: 'Confirm the object is gone', from: 'api', to: 'cli',
        detail: 'The API server has completed deletion. A fresh GET for ConfigMap m14 now returns NotFound.',
        field: 'GET ConfigMap m14', before: '200 OK with deletionTimestamp', after: '404 Not Found',
      },
    ],
    lab: {
      href: '/labs/m14/', label: 'Inspect and release the practice finalizer',
      question: 'What should you check before removing an unfamiliar finalizer?',
      answer: 'Identify the controller and the cleanup associated with the key. Removing it early can leave resources behind that Kubernetes can no longer track through the deleted object.',
      check: 'Read metadata.deletionTimestamp and metadata.finalizers after deletion, then verify the object is gone after releasing the teaching key.',
    },
  },
  'm06-l03-startup': {
    label: 'Inspect the crash loop',
    scope: 'A Pod starts, but its app exits before becoming Ready. Follow the retries, read the previous container’s log, and fix the setting in the Deployment.',
    model: 'Uses a deliberately failing startup check in the lesson exercise. The animation compresses the kubelet’s retry delays and groups the rollout’s controller actions.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 166 },
      deployment: { kind: 'object', label: 'Deployment', area: 'Pod template', x: 112, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'Restarts containers', x: 320, y: 166 },
      replica: { kind: 'object', label: 'ReplicaSet', area: 'Creates Pods', x: 320, y: 53 },
      process: { kind: 'pod', label: 'App container', area: 'Startup script', x: 528, y: 166 },
      pod: { kind: 'pod', label: 'Pod', area: 'Container status', x: 528, y: 53 },
    },
    events: [
      {
        id: 'start-app', title: 'Start the app container', from: 'kubelet', to: 'process',
        detail: 'The image is available, so the worker starts the container. Its startup script checks for APP_CONFIG before reporting readiness.',
        field: 'Container process', before: 'Waiting to start', after: 'Running the startup script',
      },
      {
        id: 'record-startup-exit', title: 'The app exits before it is Ready', from: 'process', to: 'kubelet',
        detail: 'APP_CONFIG is missing. The process writes a message to its log and exits with code 1. The worker records the termination.',
        field: 'Last container termination', before: 'No previous exit', after: 'Error, exit code 1',
      },
      {
        id: 'delay-next-restart', title: 'Wait before trying again', from: 'kubelet', to: 'pod',
        detail: 'The kubelet restarts the container as the Pod’s policy allows. Repeated failures cause a delay between attempts. CrashLoopBackOff is the container’s waiting reason and can appear in kubectl get pods.',
        field: 'Container waiting reason', before: 'Previous attempt terminated', after: 'CrashLoopBackOff',
      },
      {
        id: 'read-previous-logs', title: 'Read the previous container logs', from: 'cli', to: 'kubelet',
        detail: 'kubectl logs --previous requests the terminated container’s log through the API server. The log names the setting that the display status alone cannot identify.',
        field: 'Evidence from the failed start', before: 'CrashLoopBackOff, exit code 1', after: 'APP_CONFIG is required',
      },
      {
        id: 'correct-pod-template', title: 'Set the missing environment variable', from: 'cli', to: 'deployment',
        detail: 'kubectl set env changes the Deployment’s Pod template. That starts a rollout with the corrected setting.',
        field: 'APP_CONFIG in the Pod template', before: 'Missing', after: 'ready',
      },
      {
        id: 'replacement-ready', title: 'The replacement Pod becomes Ready', from: 'replica', to: 'pod',
        detail: 'The new ReplicaSet creates a Pod from the corrected template. Its app keeps running and passes the readiness check. The rollout can finish once the new replica is available.',
        field: 'Deployment availability', before: 'No available replica', after: 'One available replica',
      },
    ],
    lab: {
      href: '#practice-reproduce-a-crash-loop', label: 'Reproduce and fix the startup failure',
      question: 'If kubectl reports CrashLoopBackOff again, can you tell which configuration value is missing from that message alone?',
      answer: 'The waiting reason only tells you that retries are being delayed. Read the previous container logs and termination details to find this failure’s cause.',
      check: 'Read the last exit code and previous logs, then compare the Pod name and readiness before and after the rollout.',
    },
  },
  'm09-l02-binding': {
    label: 'Inspect a Pending claim',
    scope: 'A report needs local storage. Follow a healthy claim that starts Pending, then compare it with a separate claim whose StorageClass is missing.',
    model: 'Uses kind’s standard local-path StorageClass, which delays provisioning until a consumer is scheduled. The chosen worker can vary. Other classes and drivers can behave differently.',
    actors: {
      class: { kind: 'object', label: 'StorageClass', area: 'Class lookup', x: 112, y: 53 },
      claim: { kind: 'object', label: 'PVC', area: 'Requests storage', x: 320, y: 53 },
      consumer: { kind: 'pod', label: 'Report Pod', area: 'Mounts the claim', x: 528, y: 166 },
      scheduler: { kind: 'control', label: 'Scheduler', area: 'Chooses a worker', x: 528, y: 53 },
      volume: { kind: 'storage', label: 'PersistentVolume', area: 'Local to the worker', x: 112, y: 166 },
      provisioner: { kind: 'control', label: 'Local provisioner', area: 'Creates the volume', x: 320, y: 166 },
    },
    events: [
      {
        id: 'wait-for-consumer', title: 'Wait for a consumer', from: 'class', to: 'claim',
        detail: 'The report-data claim names standard. That class uses WaitForFirstConsumer. With no Pod using the claim, provisioning is deferred. The claim’s event explains why it is Pending.',
        field: 'Claim state', before: 'Claim submitted', after: 'Pending / WaitForFirstConsumer',
      },
      {
        id: 'create-report-pod', title: 'Create the Pod that uses the claim', from: 'consumer', to: 'scheduler',
        detail: 'The report-reader Pod refers to the claim in its volume list. The scheduler can now evaluate where the Pod and its storage can run together.',
        field: 'Consumer for report-data', before: 'No Pod uses the claim', after: 'report-reader requests the claim',
      },
      {
        id: 'select-node-for-provisioning', title: 'Choose a worker for provisioning', from: 'scheduler', to: 'claim',
        detail: 'For this dynamically provisioned claim, the scheduler records the selected worker on the PVC. The local provisioner uses that choice to place the volume on the same worker.',
        field: 'PVC selected node annotation', before: 'Unset', after: 'Selected worker',
      },
      {
        id: 'bind-volume', title: 'Provision and bind the local volume', from: 'provisioner', to: 'volume',
        detail: 'The provisioner creates a volume whose node affinity matches that worker. The claim binds to the new PersistentVolume.',
        field: 'PVC phase / assigned volume', before: 'Pending / no volume', after: 'Bound / local PersistentVolume',
      },
      {
        id: 'run-with-mounted-volume', title: 'Start the Pod with its volume mounted', from: 'scheduler', to: 'consumer',
        detail: 'The scheduler can finish binding the Pod to the worker. The kubelet starts it with the volume mounted at /data.',
        field: 'Report Pod', before: 'Waiting for storage to bind', after: 'Ready with /data mounted',
      },
      {
        id: 'compare-missing-class', title: 'Compare a claim with a missing class', from: 'claim', to: 'class',
        detail: 'The separate p03 claim names p03-missing. Its Pod cannot trigger provisioning through a class the cluster does not have. In this disposable lab, learners recreate the unbound practice claim with standard.',
        field: 'Two claims with the same phase', before: 'standard: Pending, waiting for a consumer', after: 'p03-missing: Pending, class not found',
      },
    ],
    lab: {
      href: '/labs/p03/', label: 'Diagnose and repair the missing class',
      question: 'What should you check before deciding whether a Pending claim needs a fix?',
      answer: 'Check whether the named StorageClass exists, read its binding mode, and inspect the claim’s events. A delayed-binding claim can wait normally for its first consumer.',
      check: 'Compare kubectl describe pvc with kubectl get storageclass. Look at the actual class name and event message before repairing the unbound teaching claim.',
    },
  },
  'm14-l02-apply-owners': {
    label: 'Inspect the apply conflict',
    scope: 'A Git manager and a human manager both apply the same ConfigMap field. Follow the rejected change and the successful apply when they agree on the value.',
    model: 'Uses two Server-Side Apply requests to one teaching ConfigMap. Ownership evidence is scoped to data.release. The API server may track other fields for these managers as well.',
    actors: {
      git: { kind: 'actor', label: 'Git field manager', area: 'kv-gitops', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Field ownership check', x: 320, y: 53 },
      human: { kind: 'actor', label: 'Human field manager', area: 'kv-human', x: 528, y: 53 },
      config: { kind: 'object', label: 'ConfigMap', area: 'm14-ownership', x: 320, y: 166 },
    },
    events: [
      {
        id: 'apply-git-value', title: 'Apply the Git value', from: 'git', to: 'api',
        detail: 'The first Server-Side Apply request creates m14-ownership with data.release set to git-declared. The API server records kv-gitops as the manager of that field.',
        field: 'Live value / field manager', before: 'No ConfigMap', after: 'git-declared / kv-gitops',
      },
      {
        id: 'apply-different-value', title: 'Apply a different value as the human manager', from: 'human', to: 'api',
        detail: 'kv-human tries to set data.release to human-declared. The API server finds that kv-gitops already owns the field and that the incoming value differs.',
        field: 'Live value compared with the incoming value', before: 'git-declared', after: 'human-declared requested',
      },
      {
        id: 'reject-conflicting-value', title: 'Reject the conflicting value', from: 'api', to: 'human',
        detail: 'The API reports a conflict with kv-gitops on .data.release. The rejected change leaves the stored ConfigMap unchanged.',
        field: 'Apply response / live data.release', before: 'Change requested / git-declared', after: '409 Conflict / git-declared',
      },
      {
        id: 'apply-agreed-value', title: 'Apply the value both managers agree on', from: 'human', to: 'api',
        detail: 'kv-human applies the original file with data.release set to git-declared. Because the value is the same, the apply can succeed and record kv-human as a co-owner.',
        field: 'Requested data.release from kv-human', before: 'human-declared', after: 'git-declared',
      },
      {
        id: 'inspect-shared-ownership', title: 'Confirm both managers own the field', from: 'api', to: 'config',
        detail: 'The live release value is still git-declared. The managedFields entries now list data.release under both managers. Future changes to that shared field still need to account for both claims.',
        field: 'Owners of data.release', before: 'kv-gitops', after: 'kv-gitops and kv-human',
      },
    ],
    lab: {
      href: '#practice-capture-a-conflict-instead-of-suppressing-it', label: 'Reproduce the conflict and check the owners',
      question: 'If the apply is rejected, what should you check to confirm whether it changed the object?',
      answer: 'Read the live value and check which manager owns that field. In this exercise, both stay the same after the conflict.',
      check: 'Use kubectl get with --show-managed-fields before the conflict and after both managers have applied the agreed value.',
    },
  },
  'm04-l03-config': {
    label: 'Inspect the ConfigMap update',
    scope: 'One container gets its mode from an environment variable and its color from a ConfigMap volume. Edit both values and compare when the container sees them.',
    model: 'The projection refresh delay is compressed. The file is mounted as part of a ConfigMap volume. An app that caches the file still needs to reread it.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      config: { kind: 'object', label: 'ConfigMap', area: 'application-settings', x: 320, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'Worker node', x: 320, y: 166 },
      file: { kind: 'object', label: 'Mounted file', area: 'settings.ini', x: 528, y: 166 },
      env: { kind: 'object', label: 'App environment', area: 'MODE', x: 112, y: 166 },
    },
    events: [
      {
        id: 'read-original-config', title: 'Read the original configuration', from: 'kubelet', to: 'env',
        detail: 'When the container starts, the kubelet resolves MODE from the ConfigMap. It also projects settings.ini into the volume. Both reads reflect the original values.',
        field: 'Initial environment / file', before: 'Container starting', after: 'MODE=training / color=blue',
      },
      {
        id: 'patch-configmap', title: 'Change both values in the ConfigMap', from: 'cli', to: 'config',
        detail: 'The API stores the patch. The container continues to run with its original environment. The mounted data can lag behind the API until projection refreshes.',
        field: 'ConfigMap data', before: 'training / blue', after: 'review / green',
      },
      {
        id: 'refresh-projection', title: 'Refresh the mounted file', from: 'kubelet', to: 'file',
        detail: 'After the kubelet refreshes the projection, opening settings.ini again reads color=green. The existing container still has the MODE value it received at startup.',
        field: 'Existing container reads', before: 'MODE=training / color=blue', after: 'MODE=training / color=green',
      },
      {
        id: 'read-replacement-environment', title: 'Read the replacement container’s environment', from: 'kubelet', to: 'env',
        detail: 'The lab replaces the standalone Pod. At startup the new container reads the current ConfigMap value for MODE. The projected file remains green.',
        field: 'MODE read at startup', before: 'training', after: 'review',
      },
    ],
    lab: {
      href: '#practice-predict-configuration-refresh', label: 'Observe both values in kind',
      question: 'Can reopening settings.ini change an app’s existing MODE environment variable?',
      answer: 'Reopening the file can pick up the projection. The process environment is a separate value set when the container starts.',
      check: 'Compare printenv MODE and cat settings.ini before and after projection refresh, then on the replacement Pod.',
    },
  },
  'm12-l03-metrics-pipeline': {
    label: 'Inspect the metric scrape',
    scope: 'Follow a counter sample from an app endpoint into Prometheus, then break the scrape path and compare the query results.',
    model: 'The lab serves a fixed counter. The trace compresses the scrape interval and groups HTTP transport, parsing, and storage.',
    actors: {
      app: { kind: 'pod', label: 'App endpoint', area: 'GET /metrics', x: 112, y: 53 },
      scrape: { kind: 'control', label: 'Prometheus scraper', area: 'Job app', x: 320, y: 53 },
      storage: { kind: 'storage', label: 'Time series', area: 'Value + timestamp', x: 528, y: 53 },
      query: { kind: 'actor', label: 'Query client', area: 'PromQL', x: 528, y: 166 },
    },
    events: [
      {
        id: 'scrape-endpoint', title: 'Scrape the app endpoint', from: 'scrape', to: 'app',
        detail: 'The configured job sends GET /metrics to the app Service. The response includes the example counter at 42.',
        field: 'Scrape response', before: 'Waiting for the first scrape', after: 'app_requests_total 42',
      },
      {
        id: 'store-sample', title: 'Store the counter sample', from: 'scrape', to: 'storage',
        detail: 'Prometheus parses the response and records the counter with its timestamp and target labels. It also records up=1 for this successful scrape.',
        field: 'Latest samples', before: 'No observations', after: 'app_requests_total=42 / up=1',
      },
      {
        id: 'query-sample', title: 'Query the sample', from: 'storage', to: 'query',
        detail: 'The instant query reads the stored time series. It returns the sample from the scrape, without making an extra request to the application.',
        field: 'Query result', before: 'app_requests_total requested', after: '42',
      },
      {
        id: 'record-scrape-failure', title: 'Record a failed scrape', from: 'scrape', to: 'storage',
        detail: 'The app Service was removed. Prometheus still has the configured target, but the next scrape fails and up changes to 0. That is evidence about the scrape path.',
        field: 'Prometheus up for the app target', before: '1', after: '0',
      },
    ],
    lab: {
      href: '#practice-follow-one-metric', label: 'Scrape and query the example counter',
      question: 'What does up=0 tell you about the number of requests the app handled?',
      answer: 'It tells you the scrape failed. You need a successful scrape and an appropriate application metric to measure traffic.',
      check: 'Query the counter first, then remove the app Service and query up after the next scrape.',
    },
  },
  'm18-l01-etcd-quorum': {
    label: 'Inspect the quorum decision',
    scope: 'Try the same kind of API write with three, two, and one available etcd voter. Restart an original voter and observe writes resume.',
    model: 'Uses three stacked control-plane members in a disposable kind cluster. Leader elections and retries are compressed. The example restores an original member with its data intact.',
    actors: {
      client: { kind: 'actor', label: 'kubectl', area: 'ConfigMap write', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Stores API objects', x: 320, y: 53 },
      a: { kind: 'storage', label: 'etcd voter A', area: 'Stays up', x: 528, y: 53 },
      c: { kind: 'storage', label: 'etcd voter C', area: 'Stopped first', x: 528, y: 166 },
      b: { kind: 'storage', label: 'etcd voter B', area: 'Stopped second', x: 320, y: 166 },
    },
    events: [
      {
        id: 'write-with-three-voters', title: 'Write with all voters available', from: 'client', to: 'api',
        detail: 'The API server sends the storage operation to etcd. A voting majority can commit it, so the client sees a successful ConfigMap creation.',
        field: 'Available voters / ConfigMap write', before: '3 of 3 / requested', after: '3 of 3 / commits',
      },
      {
        id: 'stop-first-voter', title: 'Lose one voter and keep writing', from: 'a', to: 'b',
        detail: 'Voter C is unavailable. Once a leader is active, A and B still form a majority of the three configured voters. The next write can commit.',
        field: 'Available voters / ConfigMap write', before: '3 of 3 / commits', after: '2 of 3 / commits',
      },
      {
        id: 'lose-majority', title: 'Lose the second voter', from: 'api', to: 'a',
        detail: 'Voter B stops as well. A surviving process can still accept connections, but one vote cannot commit a new entry. The client sees an error or a timeout.',
        field: 'Available voters / ConfigMap write', before: '2 of 3 / commits', after: '1 of 3 / cannot commit',
      },
      {
        id: 'restore-majority', title: 'Bring an original voter back', from: 'b', to: 'a',
        detail: 'B rejoins with its original data. Two voters can once again elect a leader and commit new entries. A fresh API write succeeds.',
        field: 'Available voters / ConfigMap write', before: '1 of 3 / cannot commit', after: '2 of 3 / commits',
      },
    ],
    lab: {
      href: '#practice-test-quorum-in-disposable-kind', label: 'Test writes in a disposable HA cluster',
      question: 'How many healthy voters does this three-member cluster need to commit a write?',
      answer: 'Two. Quorum is calculated from configured voting membership, so stopping a voter does not reduce the majority needed.',
      check: 'Compare ConfigMap writes with one member stopped, two stopped, and one of them restored.',
    },
  },
  'm01-l03-port-path': {
    label: 'Inspect the published port',
    scope: 'Connect from the laptop to nginx and see which port belongs to each side of the connection.',
    model: 'Uses a Docker port published to IPv4 loopback. The implementation of forwarding can differ across Docker hosts and Docker Desktop.',
    actors: {
      client: { kind: 'actor', label: 'curl', area: 'Your laptop', x: 112, y: 53 },
      host: { kind: 'service', label: 'Published port', area: '127.0.0.1:8080', x: 320, y: 53 },
      docker: { kind: 'control', label: 'Docker forwarding', area: 'Host to container', x: 320, y: 166 },
      web: { kind: 'pod', label: 'nginx', area: 'Container TCP 80', x: 528, y: 166 },
    },
    events: [
      {
        id: 'publish-host-port', title: 'Publish a local host port', from: 'client', to: 'host',
        detail: 'The Docker run command starts nginx and makes host TCP 8080 on loopback a published endpoint. The server inside the container listens on port 80.',
        field: 'Published endpoint', before: 'No mapping', after: '127.0.0.1:8080 → container port 80',
      },
      {
        id: 'forward-to-container', title: 'Forward to the container port', from: 'docker', to: 'web',
        detail: 'curl connects to the published host endpoint. Docker forwards that connection to nginx on the container port.',
        field: 'Connection destination', before: '127.0.0.1:8080', after: 'Container TCP port 80',
      },
      {
        id: 'return-http-response', title: 'Read the HTTP response', from: 'web', to: 'docker',
        detail: 'nginx returns its welcome page for GET /. The reply travels back over the connection. A request for a missing path still reaches nginx and returns an HTTP 404.',
        field: 'Response for each path', before: 'GET / → 200 OK', after: 'GET /does-not-exist → 404 Not Found',
      },
      {
        id: 'release-host-port', title: 'Stop the container and retry', from: 'client', to: 'host',
        detail: 'Stopping the container removes its published endpoint. With no other program listening there, the next connection fails before HTTP.',
        field: 'Request result', before: 'HTTP response from nginx', after: 'Connection refused',
      },
    ],
    lab: {
      href: '#walkthrough-publish-a-local-training-port',
      label: 'Run the loopback port exercise',
      question: 'If curl returns an HTTP 404, did the connection reach an HTTP server?',
      answer: 'Yes. The server received the request and answered that the path was missing.',
      check: 'Compare the two HTTP responses, then repeat the original request after stopping the container.',
    },
  },
  'm03-l03-context': {
    label: 'Inspect the command target',
    scope: 'Two namespaces hold the same ConfigMap name. Follow a kubectl lookup and override the namespace for just one command.',
    model: 'Both commands use the same local kind cluster and API identity. The exercise changes a context preference only in a temporary kubeconfig copy.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      cfg: { kind: 'object', label: 'Lab context', area: 'kind-kv-lab', x: 320, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Same cluster', x: 528, y: 53 },
      a: { kind: 'object', label: 'Namespace A', area: 'catalog = blue', x: 320, y: 166 },
      b: { kind: 'object', label: 'Namespace B', area: 'catalog = green', x: 528, y: 166 },
    },
    events: [
      {
        id: 'choose-lab-context', title: 'Choose the lab context', from: 'cli', to: 'cfg',
        detail: 'kubectl reads the specified context from its kubeconfig. The context selects the cluster and identity and supplies a default namespace when the command has no namespace flag.',
        field: 'Selected context', before: 'No explicit API target yet', after: 'kind-kv-lab with default namespace kv-context-a',
      },
      {
        id: 'lookup-context-namespace', title: 'Read the ConfigMap in the default namespace', from: 'cfg', to: 'a',
        detail: 'The request goes to the lab cluster, scoped to kv-context-a. The API returns the ConfigMap named catalog from that namespace.',
        field: 'Default target / value', before: 'Context points to kv-context-a', after: 'kv-context-a / blue',
      },
      {
        id: 'override-namespace', title: 'Override the namespace for one request', from: 'api', to: 'b',
        detail: 'The --namespace flag changes the request path for this lookup. The API server returns the different ConfigMap also named catalog.',
        field: 'ConfigMap target / value', before: 'kv-context-a / blue', after: 'kv-context-b / green',
      },
      {
        id: 'check-default-again', title: 'Read the default again', from: 'cli', to: 'cfg',
        detail: 'A second command without the namespace flag uses the context’s stored default again. The override was limited to the preceding request.',
        field: 'Namespace preference', before: 'kv-context-a', after: 'kv-context-a',
      },
    ],
    lab: {
      href: '#practice-compare-two-namespaces',
      label: 'Read the same name in two namespaces',
      question: 'Does --namespace change the context for later commands?',
      answer: 'The flag scopes one request. A later command uses the context’s default unless it supplies another namespace.',
      check: 'Compare the values returned before, during, and after the namespace override.',
    },
  },
  'm15-l03-lease-election': {
    label: 'Inspect the leadership handoff',
    scope: 'Two teaching controllers contend for the same Lease. Watch the first controller stop renewing, then see the second take over.',
    model: 'The contenders use one workstation clock and win writes through Kubernetes resourceVersion checks. Timings are illustrative. A Lease does not fence unrelated external writers.',
    actors: {
      a: { kind: 'control', label: 'Controller A', area: 'Original holder', x: 112, y: 53 },
      lease: { kind: 'object', label: 'Election Lease', area: 'demo-election', x: 320, y: 53 },
      b: { kind: 'control', label: 'Controller B', area: 'Standby contender', x: 528, y: 53 },
      read: { kind: 'actor', label: 'kubectl', area: 'Read-only evidence', x: 320, y: 166 },
    },
    events: [
      {
        id: 'observe-leader-renewal', title: 'Observe the current leader renew', from: 'a', to: 'lease',
        detail: 'Controller A is the recorded holder. Successful renewals advance renewTime while holderIdentity stays the same.',
        field: 'Lease record', before: 'Holder A / earlier renewTime', after: 'Holder A / later renewTime',
      },
      {
        id: 'stop-renewing', title: 'Let the current holder stop renewing', from: 'a', to: 'lease',
        detail: 'Controller A stops renewing. Its last renewal remains recorded. The standby waits for the lease window to expire before trying to take over.',
        field: 'Lease record', before: 'Renewals arriving', after: 'Last renewTime stops advancing',
      },
      {
        id: 'transfer-scheduler-lease', title: 'A standby contender acquires the Lease', from: 'b', to: 'lease',
        detail: 'After the previous lease expires, B submits its identity with the version of the Lease it read. The API accepts the update if that version is still current.',
        field: 'Lease holder', before: 'Controller A', after: 'Controller B',
      },
      {
        id: 'verify-new-renewal', title: 'Read the new holder and its renewals', from: 'lease', to: 'read',
        detail: 'The watcher sees a different holderIdentity. Controller B continues renewing the Lease, so the next read can show an advancing timestamp for the new holder.',
        field: 'Watch observations', before: 'Holder changed', after: 'New holder renews',
      },
    ],
    lab: {
      href: '#practice-observe-a-live-lease-handoff',
      label: 'Observe the live Lease handoff',
      question: 'If the recorded renew time stops, has the holder already changed?',
      answer: 'The record can still name the old holder while contenders wait. Look for the changed identity and then a fresh renewal.',
      check: 'Record holderIdentity, leaseTransitions, and renewTime before A stops renewing and after the handoff.',
    },
  },
  'm17-l01-cpu-memory-boundary': {
    label: 'Inspect CPU and memory limits',
    scope: 'Compare two Pods on Linux. A CPU-bound task uses up its quota, while a separate task exceeds its container’s memory limit.',
    model: 'The teaching Pods use different limits and deliberately simple workloads. The CPU check reads cgroup v2 counters. The memory Pod uses restartPolicy Never so its termination stays visible.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Reads Pod status', x: 112, y: 53 },
      quota: { kind: 'object', label: 'CPU quota', area: '50m in the lab', x: 320, y: 53 },
      busy: { kind: 'pod', label: 'CPU task', area: 'Keeps running', x: 528, y: 53 },
      kernel: { kind: 'control', label: 'Linux kernel', area: 'cgroup enforcement', x: 320, y: 166 },
      mem: { kind: 'pod', label: 'Memory task', area: '32 MiB memory limit', x: 528, y: 166 },
    },
    events: [
      {
        id: 'consume-cpu-quota', title: 'Use the allowed CPU time', from: 'quota', to: 'busy',
        detail: 'The CPU task continually asks for CPU. After it uses the runtime available in a scheduling period, the kernel delays it until CPU time is replenished.',
        field: 'CPU task', before: 'Runnable and consuming quota', after: 'Runnable but throttled',
      },
      {
        id: 'read-throttle-count', title: 'See repeated throttling', from: 'kernel', to: 'busy',
        detail: 'The container keeps running. Repeated reads of cpu.stat show nr_throttled increasing while the workload is busy.',
        field: 'CPU container evidence', before: 'Running / initial nr_throttled', after: 'Running / higher nr_throttled',
      },
      {
        id: 'enforce-memory-limit', title: 'Hit the separate memory limit', from: 'kernel', to: 'mem',
        detail: 'The memory task attempts to write more data to its memory-backed volume than its limit allows. The kernel kills the process and Kubernetes records the termination reason.',
        field: 'Memory container state', before: 'Running', after: 'Terminated / OOMKilled',
      },
      {
        id: 'compare-limit-results', title: 'Compare the two limit outcomes', from: 'cli', to: 'quota',
        detail: 'The CPU example is still running with throttling evidence. The memory example shows a terminated container and the Pod is Failed under this example’s restart policy.',
        field: 'Evidence at the two limits', before: 'CPU: nr_throttled rises / Running', after: 'Memory: OOMKilled / Failed',
      },
    ],
    lab: {
      href: '#practice-explain-the-observed-termination',
      label: 'Compare the live CPU and memory evidence',
      question: 'If a process is still running and nr_throttled rises, which limit explains the observation?',
      answer: 'That counter shows CPU throttling. Inspect the terminated container reason separately when investigating a memory-limit kill.',
      check: 'Compare two reads of cpu.stat and the state of the OOM exercise Pod.',
    },
  },
  'm19-l01-gitops-loop': {
    label: 'Inspect the drift repair',
    scope: 'Compare a declared checkout setting with the live ConfigMap after an emergency edit, then restore the approved value.',
    model: 'The operator compares and applies the declaration by hand in this exercise. A GitOps controller can automate these decisions under its sync policy.',
    actors: {
      git: { kind: 'object', label: 'Declared source', area: 'resources.yaml', x: 112, y: 53 },
      compare: { kind: 'control', label: 'Comparison', area: 'Desired vs live', x: 320, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Accepts the write', x: 528, y: 53 },
      manual: { kind: 'actor', label: 'Manual edit', area: 'Emergency change', x: 528, y: 166 },
      live: { kind: 'object', label: 'Live ConfigMap', area: 'm19', x: 320, y: 166 },
    },
    events: [
      {
        id: 'declare-git-value', title: 'Apply the declared setting', from: 'git', to: 'compare',
        detail: 'The lab starts with resources.yaml declaring git-declared. Applying it creates the live ConfigMap with the same value.',
        field: 'Declared / live release', before: 'git-declared / absent', after: 'git-declared / git-declared',
      },
      {
        id: 'edit-live-setting', title: 'Change only the live setting', from: 'manual', to: 'api',
        detail: 'The manual patch stores manual-drift. The source file still defines git-declared.',
        field: 'Live data.release', before: 'git-declared', after: 'manual-drift',
      },
      {
        id: 'detect-live-drift', title: 'Compare the declaration with the live value', from: 'compare', to: 'api',
        detail: 'The comparison reads the source and the stored object. The value mismatch is evidence of drift. In a GitOps controller, detecting drift and deciding to sync are separate steps.',
        field: 'Declared / live release', before: 'git-declared / git-declared', after: 'git-declared / manual-drift',
      },
      {
        id: 'reconcile-declared-value', title: 'Reapply the approved declaration', from: 'api', to: 'live',
        detail: 'The lab explicitly approves this one field takeover and applies the original declaration. A subsequent GET confirms that the source and live setting agree again.',
        field: 'Live data.release', before: 'manual-drift', after: 'git-declared',
      },
    ],
    lab: {
      href: '/labs/m19/',
      label: 'Detect and repair drift in the platform lab',
      question: 'If the comparison shows drift, has the live value changed back yet?',
      answer: 'Comparison reports the difference. A successful write is needed to restore the approved declaration.',
      check: 'Read data.release after the manual patch and after applying the declaration again.',
    },
  },
  'm20-l01-stateless-recovery': {
    label: 'Inspect the recovered request path',
    scope: 'Take an on-call investigation from the first failing request to the client’s proof of recovery. Keep the existing healthy Pods in place.',
    model: 'Uses the stateless capstone’s resource names. Endpoint propagation and the wait before retrying are compressed.',
    actors: {
      client: { kind: 'pod', label: 'Probe client', area: 'm20-client', x: 112, y: 53 },
      service: { kind: 'service', label: 'Service', area: 'm20-web', x: 320, y: 53 },
      slices: { kind: 'object', label: 'EndpointSlices', area: 'Ready addresses', x: 528, y: 53 },
      cli: { kind: 'actor', label: 'kubectl', area: 'Operator', x: 320, y: 166 },
      pods: { kind: 'pod', label: 'Web Pods', area: 'app=m20-web', x: 528, y: 166 },
    },
    events: [
      {
        id: 'confirm-client-failure', title: 'Confirm the client’s request fails', from: 'client', to: 'service',
        detail: 'The client can address the Service, but its HTTP request fails. The application’s Deployment still has two Ready replicas.',
        field: 'Ready Pods / client result', before: '2 Ready / checking request', after: '2 Ready / HTTP fails',
      },
      {
        id: 'compare-selector-and-labels', title: 'Compare the Service selector and Pod labels', from: 'service', to: 'slices',
        detail: 'The Service still selects app=broken-selector. The ready Pods carry app=m20-web, so no eligible endpoint is published for the Service.',
        field: 'Selector / eligible endpoints', before: 'Checking backend discovery', after: 'app=broken-selector / 0',
      },
      {
        id: 'repair-service-selector', title: 'Repair only the Service selector', from: 'cli', to: 'service',
        detail: 'Patch the Service to select app=m20-web. The Deployment and the Pod UIDs can stay the same.',
        field: 'Service selector', before: 'app=broken-selector', after: 'app=m20-web',
      },
      {
        id: 'observe-endpoints-return', title: 'Observe the ready addresses return', from: 'slices', to: 'pods',
        detail: 'The EndpointSlice controller publishes addresses for the two matching Ready Pods. Wait for that change to reach the forwarding layer.',
        field: 'Eligible endpoints', before: '0', after: '2',
      },
      {
        id: 'verify-client-recovery', title: 'Repeat the request from the same client', from: 'client', to: 'service',
        detail: 'The same client requests the same URL after forwarding catches up. This time a backend answers. That is the evidence that the full path works again.',
        field: 'HTTP request from the same client', before: 'Fails with no eligible endpoints', after: '200 OK from m20-web',
      },
    ],
    lab: {
      href: '/labs/m20-stateless/',
      label: 'Run the stateless recovery capstone',
      question: 'What result best shows that users can reach the app again?',
      answer: 'A successful retry from the same client to the same Service proves the whole request path. Endpoint state tells you just one part of that path is ready.',
      check: 'Save the initial request result, the selector mismatch, the recovered endpoints, and the final HTTP response.',
    },
  },
};

export function getEventTrace(id: string) {
  return traces[id];
}
