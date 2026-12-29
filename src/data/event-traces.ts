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
    label: 'Follow one request',
    scope: 'A client calls a Service, and the request arrives at a Pod. First you see how the node learns the way, then you follow one HTTP request.',
    model: 'The addresses are examples. The node uses kube-proxy with iptables. The client already knows the address of the Service.',
    actors: {
      controller: { kind: 'control', label: 'EndpointSlice controller', area: 'Control plane', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      proxy: { kind: 'control', label: 'kube-proxy', area: 'On the node', x: 528, y: 53 },
      client: { kind: 'pod', label: 'Client Pod', area: '10.244.1.5', x: 112, y: 166 },
      rules: { kind: 'service', label: 'Rules on the node', area: 'In the kernel', x: 320, y: 166 },
      backend: { kind: 'pod', label: 'nginx Pod', area: '10.244.1.7:80', x: 528, y: 166 },
    },
    events: [
      {
        id: 'publish-endpoints', title: 'Write down who is ready', from: 'controller', to: 'api',
        detail: 'The controller looks for Pods that fit the Service, and writes their addresses and their state into an EndpointSlice.',
        field: 'Ready addresses in the EndpointSlice', before: 'None yet', after: '10.244.1.7:80',
      },
      {
        id: 'install-rules', title: 'Teach the node the way', from: 'proxy', to: 'rules',
        detail: 'kube-proxy reads the list and writes rules into the kernel of the node. This happens before anybody calls.',
        field: 'Where the node sends calls for 10.96.0.42:8080', before: 'Nowhere yet', after: '10.244.1.7:80',
      },
      {
        id: 'connect', title: 'Call the Service', from: 'client', to: 'rules',
        detail: 'The client opens a connection to the address of the Service, at port 8080. The node finds a rule that fits.',
        field: 'Address that the client calls', before: 'No connection', after: '10.96.0.42:8080',
      },
      {
        id: 'rewrite-destination', title: 'Change the address on the way', from: 'rules', to: 'backend',
        detail: 'No machine really has the address of the Service. So the node replaces it with the address of a Pod, and the request arrives at nginx.',
        field: 'Address on the packet', before: '10.96.0.42:8080', after: '10.244.1.7:80',
      },
      {
        id: 'reply', title: 'nginx answers', from: 'backend', to: 'rules',
        detail: 'The answer starts at the address of the Pod. The node still remembers what it changed on the way in.',
        field: 'HTTP answer', before: 'Still waiting', after: '200 OK from nginx',
      },
      {
        id: 'deliver-reply', title: 'Change the address back', from: 'rules', to: 'client',
        detail: 'The node puts the address of the Service back in. The client never learns which Pod answered.',
        field: 'Sender of the answer', before: '10.244.1.7:80', after: '10.96.0.42:8080',
      },
    ],
    lab: {
      href: '/labs/m06/', label: 'Check this in the Service lab',
      question: 'The selector of the Service no longer fits any Pod. What fails first, the DNS lookup or the HTTP request?',
      answer: 'DNS still gives you the address of the Service. The HTTP request fails, because there is no Pod behind it.',
      check: 'Look at the selector, the EndpointSlice and an HTTP request from the same client, before and after the repair.',
    },
  },
  'm02-l03-request': {
    label: 'Follow one Pod from the command to Ready',
    scope: 'You apply a file with one Pod called path-demo. See who does what until the Pod is Ready.',
    model: 'This is one run in which everything works. Some small steps on the node are shown as one.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      etcd: { kind: 'storage', label: 'etcd', area: 'Saves everything', x: 528, y: 53 },
      scheduler: { kind: 'control', label: 'Scheduler', area: 'Control plane', x: 112, y: 166 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'worker-a', x: 320, y: 166 },
      runtime: { kind: 'control', label: 'Container runtime', area: 'worker-a', x: 528, y: 166 },
    },
    events: [
      {
        id: 'submit-pod', title: 'Send the Pod', from: 'cli', to: 'api',
        detail: 'kubectl sends your file to the API server. The API server checks who you are, whether you may do this, and whether the file makes sense.',
        field: 'Where the Pod is', before: 'Only in your file', after: 'Sent as path-lab/path-demo',
      },
      {
        id: 'store-pod', title: 'Save the Pod', from: 'api', to: 'etcd',
        detail: 'The API server saves the Pod in etcd. The Pod now exists as a record, but no machine is working on it.',
        field: 'Record of the Pod', before: 'None', after: 'Saved with a UID, without a node',
      },
      {
        id: 'bind-pod', title: 'Choose a worker', from: 'scheduler', to: 'api',
        detail: 'The scheduler finds a worker with enough room, and writes its name into the Pod.',
        field: 'spec.nodeName', before: 'Empty', after: 'worker-a',
      },
      {
        id: 'start-container', title: 'Start the container', from: 'kubelet', to: 'runtime',
        detail: 'The kubelet on worker-a sees that this Pod is for its machine. It asks the container runtime to fetch the image and start nginx.',
        field: 'Container on worker-a', before: 'Not started', after: 'Running',
      },
      {
        id: 'report-ready', title: 'Report that it is Ready', from: 'kubelet', to: 'api',
        detail: 'The Pod can take requests now, and the kubelet writes this into the record. This is what kubectl wait was waiting for.',
        field: 'Ready in the status', before: 'False', after: 'True',
      },
    ],
    lab: {
      href: '/labs/m02/', label: 'Watch a Pod start in the lab',
      question: 'A Pod already has a node, but its container is still waiting. Which steps are done?',
      answer: 'The Pod is saved, and the scheduler has chosen a node. Now it is the kubelet’s turn.',
      check: 'Delete a Pod, and look at the new one: its UID, its node, its events and the Ready condition.',
    },
  },
  'm05-l02-rollout': {
    label: 'Follow the update, Pod by Pod',
    scope: 'rollout-demo goes from nginx 1.27.5 to 1.28.0. It wants three copies, may have one extra (maxSurge: 1), and must never have fewer than three (maxUnavailable: 0). A new Pod has to be Ready for five seconds before it counts.',
    model: 'One update in which nothing goes wrong. Old Pods that are still shutting down are not counted here.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      old: { kind: 'object', label: 'Old ReplicaSet', area: 'nginx 1.27.5', x: 112, y: 166 },
      api: { kind: 'control', label: 'API server', area: 'Knows all Pods', x: 320, y: 53 },
      deployment: { kind: 'control', label: 'Deployment controller', area: 'Decides the next step', x: 320, y: 166 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'Runs the new Pod', x: 528, y: 53 },
      replacement: { kind: 'object', label: 'New ReplicaSet', area: 'nginx 1.28.0', x: 528, y: 166 },
    },
    events: [
      {
        id: 'update-template', title: 'Change the image', from: 'cli', to: 'api',
        detail: 'You write the new image into the Deployment. Nothing has changed for the running Pods yet. They still use the old image.',
        field: 'Image in the Deployment', before: 'nginx:1.27.5', after: 'nginx:1.28.0',
      },
      {
        id: 'use-surge', title: 'Start one extra Pod', from: 'deployment', to: 'replacement',
        detail: 'The Deployment makes a new ReplicaSet and asks it for one Pod. All three old Pods stay.',
        field: 'Wanted Pods (old / new)', before: '3 / 0', after: '3 / 1',
      },
      {
        id: 'report-first-ready', title: 'The new Pod is Ready', from: 'kubelet', to: 'api',
        detail: 'It passes its readiness check. Now the five seconds begin.',
        field: 'Is the new Pod Ready?', before: 'False', after: 'True',
      },
      {
        id: 'count-replacement', title: 'Now it counts', from: 'api', to: 'deployment',
        detail: 'The new Pod stayed Ready for five seconds. There are four good Pods, one more than needed.',
        field: 'Available Pods (old / new)', before: '3 / 0', after: '3 / 1',
      },
      {
        id: 'retire-old-replica', title: 'One old Pod may go', from: 'deployment', to: 'old',
        detail: 'The Deployment asks the old ReplicaSet for one Pod less. This makes room for the next new one.',
        field: 'Wanted Pods (old / new)', before: '3 / 1', after: '2 / 1',
      },
      {
        id: 'complete-rollout', title: 'Repeat until all are new', from: 'deployment', to: 'api',
        detail: 'One new, one old, again and again, until three new Pods are there and no old one is left.',
        field: 'New Pods', before: '1', after: '3, and all available',
      },
    ],
    lab: {
      href: '/labs/m05/', label: 'Try an update and an undo in the lab',
      question: 'The first new Pod has been Ready for only two seconds. May an old Pod go already?',
      answer: 'Not yet. The new Pod has to be Ready for the full five seconds before it counts. Until then, all three old Pods are needed.',
      check: 'Change the Pod template, and compare kubectl rollout status with the history. Then undo it and look again.',
    },
  },
  'm07-l02-affinity': {
    label: 'Follow the scheduler’s choice',
    scope: 'There are three workers. The client Pod must run on one with the label workload=tools, and it would like to be in the same zone as the cache.',
    model: 'All other scores of the workers are equal here, so the wish decides.',
    actors: {
      api: { kind: 'control', label: 'API server', area: 'A Pod without a node', x: 112, y: 53 },
      scheduler: { kind: 'control', label: 'Scheduler', area: 'Chooses a node', x: 320, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'worker-a', x: 112, y: 166 },
      candidates: { kind: 'node', label: 'Workers', area: 'a, b and c', x: 528, y: 53 },
    },
    events: [
      {
        id: 'read-pending-pod', title: 'A Pod without a node', from: 'api', to: 'scheduler',
        detail: 'The scheduler sees a new Pod that has no node yet. It reads the rule, workload=tools, and the wish, close to app=cache.',
        field: 'The client Pod', before: 'Saved, without a node', after: 'In the scheduler’s queue',
      },
      {
        id: 'filter-workers', title: 'Cross out who does not fit', from: 'scheduler', to: 'candidates',
        detail: 'Worker-b has the label workload=general, so it is out. A rule is a rule. Workers a and c fit.',
        field: 'Workers that are still possible', before: 'worker-a, worker-b, worker-c', after: 'worker-a, worker-c',
      },
      {
        id: 'rank-feasible-workers', title: 'Give points for the wish', from: 'scheduler', to: 'candidates',
        detail: 'The cache runs in zone=east, and so does worker-a. It gets more points. Worker-c would also be possible.',
        field: 'Best worker', before: 'worker-a or worker-c', after: 'worker-a',
      },
      {
        id: 'record-binding', title: 'Write down the choice', from: 'scheduler', to: 'api',
        detail: 'The scheduler tells the API server: this Pod goes to worker-a.',
        field: 'spec.nodeName', before: 'Empty', after: 'worker-a',
      },
      {
        id: 'observe-binding', title: 'The kubelet takes over', from: 'api', to: 'kubelet',
        detail: 'The kubelet on worker-a sees that the Pod is for its machine. Only now does somebody start the container.',
        field: 'Who starts the Pod', before: 'Nobody', after: 'The kubelet on worker-a',
      },
    ],
    lab: {
      href: '/labs/m07/', label: 'Check a strict rule in the lab',
      question: 'The cache moves into the zone of worker-b. Can worker-b win now?',
      answer: 'No. It still does not have the label workload=tools. A wish only helps workers that passed the strict rules.',
      check: 'Compare the Pod that stays Pending with the one that runs. Read the FailedScheduling event and the nodeSelector.',
    },
  },
  'm14-l02-watch-cursor': {
    label: 'Follow a reader that watches for changes',
    scope: 'A program wants to know all ConfigMaps, always up to date. It asks once for everything, then only listens for news. Later it misses too much and has to start again.',
    model: 'A, B and C stand for real resourceVersion values. A real program takes them as they are and never calculates with them.',
    actors: {
      client: { kind: 'pod', label: 'Reader', area: 'Wants all ConfigMaps', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Has all ConfigMaps', x: 320, y: 53 },
      cache: { kind: 'storage', label: 'Its own copy', area: 'In memory', x: 112, y: 166 },
      writer: { kind: 'pod', label: 'Somebody else', area: 'Changes a ConfigMap', x: 528, y: 53 },
    },
    events: [
      {
        id: 'list-configmaps', title: 'Ask for everything once', from: 'api', to: 'client',
        detail: 'The answer has all ConfigMaps, and a number that says how new this list is. The program remembers it, like a bookmark.',
        field: 'Bookmark', before: 'None', after: 'A',
      },
      {
        id: 'start-watch', title: 'Listen from there', from: 'client', to: 'api',
        detail: 'The program says: tell me everything that happened after A. So it misses nothing, not even a change from the moment in between.',
        field: 'Watch starts at', before: 'No watch', after: 'A',
      },
      {
        id: 'write-configmap', title: 'Somebody changes a ConfigMap', from: 'writer', to: 'api',
        detail: 'The API server saves the change. The copy in the program is a little behind for a moment.',
        field: 'data.message in the cluster', before: 'fixed-point', after: 'release-two',
      },
      {
        id: 'apply-modified-event', title: 'The news arrives', from: 'api', to: 'client',
        detail: 'The API server sends the changed ConfigMap. The program updates its copy and moves its bookmark.',
        field: 'data.message in the copy', before: 'fixed-point', after: 'release-two',
      },
      {
        id: 'resume-watch', title: 'Continue after a break', from: 'client', to: 'api',
        detail: 'The connection breaks. The program comes back and says: I have everything up to B.',
        field: 'Watch starts at', before: 'No connection', after: 'B',
      },
      {
        id: 'history-expired', title: 'The bookmark is too old', from: 'api', to: 'client',
        detail: 'The API server does not keep old changes for ever. It no longer knows what happened after B, and says so.',
        field: 'Answer to the watch', before: 'Please continue from B', after: '410 Gone',
      },
      {
        id: 'rebuild-cache', title: 'Ask for everything again', from: 'client', to: 'cache',
        detail: 'The program throws its copy away and fetches a new list. It does not know every change in between, but it knows how things are now.',
        field: 'Copy and bookmark', before: 'Old copy, B', after: 'Fresh copy, C',
      },
      {
        id: 'restart-watch', title: 'Listen again', from: 'client', to: 'api',
        detail: 'A new watch starts at the new bookmark. From here on, no change is missed.',
        field: 'Watch starts at', before: 'B, too old', after: 'C',
      },
    ],
    lab: {
      href: '/labs/m15/', label: 'Watch a ConfigMap in the lab',
      question: 'The answer is 410 Gone. Does it help to ask for B once more?',
      answer: 'No, these changes are gone. The program has to fetch a new list, and watch from there.',
      check: 'The lab has a short watch that shows you the ConfigMap as it is. The expired bookmark you only see here.',
    },
  },
  'm08-l02-directions': {
    label: 'Follow a request through the rules',
    scope: 'The Pod m08-client calls the web Pod m08 at port 80. See how one NetworkPolicy closes the door, and a second one opens it for this client only.',
    model: 'The network of this cluster enforces NetworkPolicies. Each test opens a new connection.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Keeps the policies', x: 320, y: 53 },
      client: { kind: 'pod', label: 'm08-client', area: 'lab=m08', x: 112, y: 166 },
      network: { kind: 'control', label: 'Network', area: 'Checks the policies', x: 320, y: 166 },
      backend: { kind: 'pod', label: 'Web Pod m08', area: 'app=m08, port 80', x: 528, y: 166 },
    },
    events: [
      {
        id: 'establish-http-baseline', title: 'First, see that it works', from: 'client', to: 'network',
        detail: 'Without any policy, everybody may call everybody. Test this first, or you cannot tell later what the policy changed.',
        field: 'Request from m08-client', before: 'Not tested', after: 'HTTP_OK',
      },
      {
        id: 'isolate-backend-ingress', title: 'Close the door', from: 'cli', to: 'api',
        detail: 'The policy m08-deny is for the web Pods. It is about incoming traffic, and it has no rule that lets anybody in.',
        field: 'Who may come in', before: 'Everybody', after: 'Nobody',
      },
      {
        id: 'test-blocked-request', title: 'Try it again', from: 'client', to: 'network',
        detail: 'The web Pod is still healthy, and the client may still send. But nobody lets it in, so the request fails.',
        field: 'Request from m08-client', before: 'HTTP_OK', after: 'HTTP_FAILED',
      },
      {
        id: 'allow-the-client', title: 'Open it for one guest', from: 'cli', to: 'api',
        detail: 'm08-allow lets in Pods with the label lab=m08 from this namespace, at port 80. The first policy stays. Policies add up, and one that says yes is enough.',
        field: 'Who may come in at port 80', before: 'Nobody', after: 'Pods with lab=m08 in this namespace',
      },
      {
        id: 'verify-restored-http', title: 'The client is let in', from: 'network', to: 'backend',
        detail: 'm08-client has the right label, so its request arrives. Any other Pod is still turned away.',
        field: 'Request from m08-client', before: 'HTTP_FAILED', after: 'HTTP_OK',
      },
    ],
    lab: {
      href: '/labs/m08/', label: 'See all three results in the lab',
      question: 'Now somebody closes the exit of the client as well, with an egress policy and no rule. Does the open door of the web Pod help?',
      answer: 'No. Both sides have to agree: the client must be allowed to send, and the web Pod must be allowed to receive.',
      check: 'Compare the labels of the client with the two policies, then send a new request.',
    },
  },
  'm10-l01-claims': {
    label: 'Follow the data to the new Pod',
    scope: 'You delete the Pod ledger-1, but not its claim data-ledger-1. See what is new afterwards, and what is still the same.',
    model: 'The storage is healthy, and the new Pod can run on a node that reaches it.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      controller: { kind: 'control', label: 'StatefulSet controller', area: 'Wants a number 1', x: 528, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      writer: { kind: 'pod', label: 'ledger-1', area: 'The app', x: 528, y: 166 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'Mounts the volume', x: 112, y: 166 },
      volume: { kind: 'storage', label: 'Volume', area: 'Of data-ledger-1', x: 320, y: 166 },
    },
    events: [
      {
        id: 'read-original-identities', title: 'Write down who is who', from: 'api', to: 'cli',
        detail: 'Note the UID of the Pod, the UID of the claim, and the name of the volume. The app has already written one line into /data/starts.',
        field: 'Your notes', before: 'Empty', after: 'Pod UID, claim UID, name of the volume',
      },
      {
        id: 'delete-only-the-pod', title: 'Delete only the Pod', from: 'cli', to: 'api',
        detail: 'The container stops. The claim stays, and so does its volume. The StatefulSet sees that number 1 is missing.',
        field: 'Pod ledger-1', before: 'The old Pod', after: 'Gone',
      },
      {
        id: 'recreate-ordinal', title: 'A new Pod with the old name', from: 'controller', to: 'api',
        detail: 'The controller makes a new Pod and calls it ledger-1 again. The UID shows that it is another Pod.',
        field: 'UID of ledger-1', before: 'Old UID', after: 'New UID',
      },
      {
        id: 'reuse-bound-claim', title: 'It gets the old storage', from: 'kubelet', to: 'volume',
        detail: 'Number 1 always uses the claim data-ledger-1. The kubelet connects the same volume to the new Pod.',
        field: 'Who uses data-ledger-1', before: 'The old Pod', after: 'The new Pod',
      },
      {
        id: 'read-retained-file', title: 'The old line is still there', from: 'writer', to: 'volume',
        detail: 'The app writes a second line. Now you see both: the old one, and the new one. The file was in the volume, not in the Pod.',
        field: '/data/starts', before: 'One line', after: 'Two lines',
      },
    ],
    lab: {
      href: '#practice-replace-one-member-and-inspect-continuity', label: 'Replace ledger-1 yourself',
      question: 'The new Pod is called ledger-1 again. Does this prove that it is the same Pod?',
      answer: 'No. The name only says which place it has. Compare the UID to see that the Pod is new, and compare the claim to see that the storage is the same.',
      check: 'Note the UID and the volume, delete only ledger-1, and compare both with your notes.',
    },
  },
  'm16-l03-operator-repair-gc': {
    label: 'Follow the repair of a lost child',
    scope: 'Somebody deletes the ConfigMap m16. Its parent, the WebApp, is still there. See how the operator from the lab brings the ConfigMap back.',
    model: 'The operator is the small Python program from the lab, and it goes round once. What happens when the parent is deleted is another story: then Kubernetes itself removes the children.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      config: { kind: 'object', label: 'ConfigMap m16', area: 'The web page', x: 112, y: 166 },
      reconciler: { kind: 'control', label: 'Operator', area: 'A small Python program', x: 320, y: 166 },
      parent: { kind: 'object', label: 'WebApp m16', area: 'The parent', x: 528, y: 53 },
      deployment: { kind: 'object', label: 'Deployment m16', area: 'The other child', x: 528, y: 166 },
    },
    events: [
      {
        id: 'delete-configmap', title: 'The ConfigMap is deleted', from: 'cli', to: 'api',
        detail: 'The WebApp and the Deployment are still there. And the WebApp still says which web page it wants.',
        field: 'ConfigMap m16', before: 'There', after: 'Gone',
      },
      {
        id: 'read-current-parent', title: 'What does the parent want?', from: 'api', to: 'reconciler',
        detail: 'The operator reads the WebApp. From its message it knows what the ConfigMap should contain, and it notes the UID of the WebApp.',
        field: 'What the operator knows', before: 'Nothing yet', after: 'The wanted page, and the UID of the parent',
      },
      {
        id: 'check-child-absence', title: 'Is the name free?', from: 'reconciler', to: 'api',
        detail: 'The operator looks for a ConfigMap with the name m16. If one were there that belongs to somebody else, it would stop.',
        field: 'ConfigMap with the name m16', before: 'Not checked', after: 'None, so the name is free',
      },
      {
        id: 'restore-owned-configmap', title: 'Make a new one', from: 'reconciler', to: 'config',
        detail: 'The operator creates the ConfigMap again. It has the same name and the same parent, but it is a new object.',
        field: 'ConfigMap m16', before: 'Gone', after: 'New UID, same parent',
      },
      {
        id: 'preserve-existing-deployment', title: 'Leave the rest alone', from: 'reconciler', to: 'deployment',
        detail: 'The Deployment is as it should be. The operator applies it again, and nothing changes.',
        field: 'UID of the Deployment', before: 'Old UID', after: 'Same UID',
      },
    ],
    lab: {
      href: '/labs/m16/', label: 'Delete and repair the ConfigMap in the lab',
      question: 'Another ConfigMap already has the name m16, but it belongs to somebody else. May the operator take it?',
      answer: 'No. The name is not enough. The operator compares the UID of the owner, and stops if it is not its WebApp.',
      check: 'After the repair, compare the UID in the owner reference of the ConfigMap with the UID of the WebApp.',
    },
  },
  'm05-l03-probes': {
    label: 'See what each probe does',
    scope: 'One web Pod starts, is busy for a while, and later hangs. See which probe reacts, and what happens then. A second healthy Pod is behind the same Service.',
    model: 'The startup probe comes from the lesson, the other two are also in the lab. The waiting times are shortened.',
    actors: {
      web: { kind: 'pod', label: 'Web app', area: 'In one Pod', x: 112, y: 166 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'On the node', x: 112, y: 53 },
      endpoints: { kind: 'control', label: 'EndpointSlice controller', area: 'Who gets requests?', x: 528, y: 53 },
      runtime: { kind: 'control', label: 'Container runtime', area: 'On the node', x: 320, y: 166 },
    },
    events: [
      {
        id: 'finish-startup', title: 'The app has started', from: 'kubelet', to: 'web',
        detail: 'Until now, only the startup probe was running. Now the other two begin. Soon the Pod is ready and gets requests.',
        field: 'Readiness and liveness probes', before: 'Wait for the startup probe', after: 'Both are running',
      },
      {
        id: 'report-unready', title: '“Please, no more guests”', from: 'kubelet', to: 'api',
        detail: 'The readiness probe fails several times. The liveness probe is still fine, so the app keeps running.',
        field: 'Ready / restarts', before: 'True / 0', after: 'False / 0',
      },
      {
        id: 'exclude-unready-backend', title: 'The Service leaves it out', from: 'api', to: 'endpoints',
        detail: 'The controller marks the Pod as not ready in the EndpointSlice. New requests go to the other Pod.',
        field: 'ready in the EndpointSlice', before: 'true', after: 'false',
      },
      {
        id: 'readiness-recovers', title: 'It can work again', from: 'kubelet', to: 'api',
        detail: 'The next check is fine. The same container gets requests again. Nothing was restarted.',
        field: 'Ready / restarts', before: 'False / 0', after: 'True / 0',
      },
      {
        id: 'restart-container', title: 'It hangs, so start it again', from: 'kubelet', to: 'runtime',
        detail: 'Later, the liveness probe fails several times. The kubelet stops the container and starts a new one, in the same Pod.',
        field: 'Pod UID / restarts', before: 'Same Pod UID / 0', after: 'Same Pod UID / 1',
      },
    ],
    lab: {
      href: '/labs/m05/', label: 'Check the readiness probe in the lab',
      question: 'Your app needs a database, and the database is down. The app itself is healthy. Which probe should fail?',
      answer: 'The readiness probe. Then the Pod gets no requests until the database is back. If the liveness probe fails, the app is started again and again, and that does not repair the database.',
      check: 'Note the UID and the number of restarts. Then make the readiness probe fail, and look at Ready and at the EndpointSlice.',
    },
  },
  'm06-l02-dns': {
    label: 'Follow the lookup of a name',
    scope: 'A client wants to call the Service m06. See how it gets the address. Then the selector of the Service changes, and the client tries again.',
    model: 'The address is an example. The Pod has the normal DNS settings, and nobody keeps old answers.',
    actors: {
      dns: { kind: 'control', label: 'CoreDNS', area: 'Knows all names', x: 528, y: 53 },
      resolver: { kind: 'control', label: 'DNS in the Pod', area: 'Completes the name', x: 320, y: 53 },
      app: { kind: 'pod', label: 'Client', area: 'Pod in kv-lab', x: 112, y: 53 },
      service: { kind: 'service', label: 'Service m06', area: 'The object', x: 528, y: 166 },
      routing: { kind: 'service', label: 'Address of m06', area: '10.96.0.42:80', x: 320, y: 166 },
      backend: { kind: 'pod', label: 'Web Pods', area: 'Deployment m06', x: 112, y: 166 },
    },
    events: [
      {
        id: 'expand-service-name', title: 'Make the name complete', from: 'resolver', to: 'dns',
        detail: 'The client only says m06. The Pod adds the rest, with the namespace, and asks CoreDNS.',
        field: 'Name in the question', before: 'm06', after: 'm06.kv-lab.svc.cluster.local.',
      },
      {
        id: 'return-cluster-ip', title: 'CoreDNS gives the address', from: 'dns', to: 'resolver',
        detail: 'CoreDNS knows all Services. It answers with the address of the Service, not of a Pod.',
        field: 'Answer', before: 'Still waiting', after: '10.96.0.42',
      },
      {
        id: 'connect-to-service-ip', title: 'Call this address', from: 'app', to: 'routing',
        detail: 'The client opens a connection to the address that it got, at port 80.',
        field: 'Address that the client calls', before: 'No connection', after: '10.96.0.42:80',
      },
      {
        id: 'connect-via-service', title: 'Arrive at a Pod', from: 'routing', to: 'backend',
        detail: 'The node sends the connection to one of the Pods behind the Service, and the Pod answers.',
        field: 'HTTP request', before: 'On its way', after: '200 OK from a Pod',
      },
      {
        id: 'selector-stops-matching', title: 'Somebody changes the selector', from: 'service', to: 'routing',
        detail: 'Now the Service looks for a label that no Pod has. Its name and its address stay the same.',
        field: 'Pods behind the Service', before: '2', after: '0',
      },
      {
        id: 'resolve-without-backends', title: 'DNS is fine, the request is not', from: 'dns', to: 'resolver',
        detail: 'The name still gives the same address. But nobody is behind it, so the connection fails. A working name only proves that the name works.',
        field: 'Answer of DNS / Pods behind it', before: '10.96.0.42 / 2', after: '10.96.0.42 / 0',
      },
    ],
    lab: {
      href: '/labs/m06/', label: 'Compare DNS and HTTP in the lab',
      question: 'nslookup shows the right address, but HTTP fails. Where do you look next?',
      answer: 'At the Service: is the port right, and does the selector fit the labels of the Pods? The EndpointSlice shows you whether it found any.',
      check: 'Run nslookup and an HTTP request from the same client, before and after you repair the selector.',
    },
  },
  'm10-l03-termination': {
    label: 'Follow a Pod while it shuts down',
    scope: 'You delete a web Pod. Another healthy one is behind the same Service. Two things happen at the same time: the Service forgets the Pod, and the Pod finishes its work.',
    model: 'This is one possible order. Both sides work at the same time and do not wait for each other. Open connections are not cut by the change in the EndpointSlice.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      endpoints: { kind: 'control', label: 'EndpointSlice controller', area: 'Who gets requests?', x: 528, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'On the node', x: 112, y: 166 },
      runtime: { kind: 'control', label: 'Container runtime', area: 'On the node', x: 320, y: 166 },
      process: { kind: 'pod', label: 'Web app', area: 'In the old Pod', x: 528, y: 166 },
    },
    events: [
      {
        id: 'request-pod-deletion', title: 'The clock starts', from: 'cli', to: 'api',
        detail: 'The API server writes down until when the Pod has to be gone. The Pod is still there.',
        field: 'deletionTimestamp', before: 'Empty', after: 'The last moment',
      },
      {
        id: 'run-prestop-hook', title: 'First, the preStop hook', from: 'kubelet', to: 'runtime',
        detail: 'The kubelet runs what you wrote under preStop, for example a short sleep. The clock is already running.',
        field: 'On the node', before: 'The app works', after: 'The hook runs',
      },
      {
        id: 'mark-terminating-endpoint', title: 'The Service forgets it', from: 'api', to: 'endpoints',
        detail: 'At the same time, the controller marks the Pod in the EndpointSlice. New requests go to the other Pod.',
        field: 'Entry in the EndpointSlice', before: 'ready=true, terminating=false', after: 'ready=false, terminating=true',
      },
      {
        id: 'signal-web-process', title: '“Please finish”', from: 'runtime', to: 'process',
        detail: 'After the hook, the app gets the stop signal. A good app takes no new work now and finishes the requests that it has.',
        field: 'The app', before: 'Works', after: 'Finishes its work',
      },
      {
        id: 'finish-pod-shutdown', title: 'The app ends in time', from: 'process', to: 'runtime',
        detail: 'It is done before the time is over. If not, it would be stopped by force. Then the Pod disappears from the cluster.',
        field: 'The app', before: 'Finishes its work', after: 'Ended by itself',
      },
    ],
    lab: {
      href: '#practice-watch-the-endpoint-while-the-pod-exits', label: 'Watch a real shutdown',
      question: 'Does the preStop hook get extra time?',
      answer: 'No. The clock starts when you delete the Pod. Every second in preStop is missing for the app later.',
      check: 'Delete the Pod and watch ready and terminating in the EndpointSlice. When does the Pod itself disappear?',
    },
  },
  'm11-l01-authorization': {
    label: 'Follow a yes and a no',
    scope: 'A small app wants to list the Pods in kv-lab, and may. Then it wants to delete one. See why the same app gets another answer.',
    model: 'These are the ServiceAccount and the RoleBinding from the lab, and no other binding is for this app.',
    actors: {
      reader: { kind: 'pod', label: 'The app', area: 'Uses m11-reader', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Receives the request', x: 320, y: 53 },
      rbac: { kind: 'control', label: 'RBAC', area: 'Says yes or no', x: 528, y: 53 },
      binding: { kind: 'object', label: 'RoleBinding', area: 'Namespace kv-lab', x: 528, y: 166 },
      role: { kind: 'object', label: 'Role', area: 'What is allowed', x: 320, y: 166 },
    },
    events: [
      {
        id: 'identify-pod-reader', title: 'Who is asking, and for what?', from: 'reader', to: 'api',
        detail: 'The API server already knows who is calling: the ServiceAccount m11-reader. Now it looks at the wish.',
        field: 'The question', before: 'Somebody we know', after: 'May it list pods in kv-lab?',
      },
      {
        id: 'find-role-binding', title: 'Is there a binding?', from: 'rbac', to: 'binding',
        detail: 'RBAC looks for bindings with this name. It finds one in kv-lab, and it points to the Role m11-reader.',
        field: 'Where the rights come from', before: 'ServiceAccount m11-reader', after: 'RoleBinding m11-reader → Role m11-reader',
      },
      {
        id: 'match-list-rule', title: 'Is it in the Role?', from: 'binding', to: 'role',
        detail: 'The Role says: get, list and watch, for pods. List is there, so the app gets the list.',
        field: 'May it list pods?', before: 'Not decided', after: 'Yes',
      },
      {
        id: 'compare-delete-verb', title: 'Now it wants to delete', from: 'api', to: 'rbac',
        detail: 'It is the same app, and the same Role. But the word delete is not in the Role.',
        field: 'Word that RBAC looks for', before: 'list: found', after: 'delete: not found',
      },
      {
        id: 'reject-delete', title: 'The answer is no', from: 'api', to: 'reader',
        detail: 'Nothing says yes, so the answer is no. The Pod stays.',
        field: 'Answer to the same app', before: 'List Pods → 200 OK', after: 'Delete Pod → 403 Forbidden',
      },
    ],
    lab: {
      href: '/labs/m11/', label: 'Check these rights in the lab',
      question: 'Somebody makes a second binding that allows this app to delete Pods in kv-lab. Does the first Role still stop it?',
      answer: 'No. Rights add up. One yes is enough, and a Role can never forbid anything.',
      check: 'Ask kubectl auth can-i for list and for delete, both times as the same ServiceAccount.',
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
    label: 'See why the HPA waits before it shrinks',
    scope: 'The rush is over, but the Deployment still has six Pods. See why the HPA does not remove them at once.',
    model: 'The numbers are examples. Before it shrinks, the HPA looks back 300 seconds.',
    actors: {
      metrics: { kind: 'object', label: 'Metrics', area: 'CPU use', x: 112, y: 53 },
      hpa: { kind: 'control', label: 'HPA controller', area: 'Target CPU 60%', x: 320, y: 53 },
      recommendations: { kind: 'object', label: 'Its last results', area: 'Five minutes', x: 528, y: 53 },
      scale: { kind: 'object', label: 'Deployment', area: 'Wanted Pods', x: 320, y: 166 },
      pods: { kind: 'pod', label: 'Pods', area: 'Really running', x: 528, y: 166 },
    },
    events: [
      {
        id: 'read-lower-usage', title: 'It has become quiet', from: 'metrics', to: 'hpa',
        detail: 'During the rush, the HPA wanted six Pods. Now each of them uses 40m of the 200m that it asked for.',
        field: 'CPU use / target', before: '60% / 60%', after: '20% / 60%',
      },
      {
        id: 'calculate-two-replicas', title: 'Two would be enough', from: 'hpa', to: 'recommendations',
        detail: '6 Pods × 20% ÷ 60% = 2 Pods. That is also the minimum in this example.',
        field: 'What the HPA calculates', before: '6 Pods', after: '2 Pods',
      },
      {
        id: 'retain-higher-recommendation', title: 'But not yet', from: 'recommendations', to: 'hpa',
        detail: 'The HPA looks at all its results from the last five minutes and takes the highest one. That is still six. Maybe the next guests are already at the door.',
        field: 'Results of the last five minutes', before: '6 Pods, 2 Pods', after: '6 Pods wins',
      },
      {
        id: 'lower-desired-count', title: 'Now it stays quiet', from: 'hpa', to: 'scale',
        detail: 'The six is more than five minutes old and no longer counts. The HPA writes the new number into the Deployment.',
        field: 'Wanted Pods', before: '6', after: '2',
      },
      {
        id: 'observe-fewer-pods', title: 'Four Pods go home', from: 'scale', to: 'pods',
        detail: 'The Deployment removes the extra Pods. They finish their work first.',
        field: 'Running Pods', before: '6', after: '2',
      },
    ],
    lab: {
      href: '#practice-watch-all-checkpoints-not-just-the-desired-count', label: 'Watch the numbers of the HPA',
      question: 'It has been quiet for one minute. Must the HPA remove Pods now?',
      answer: 'No. The high result from the rush is still less than five minutes old, so it still counts.',
      check: 'Let the load fall, and watch three numbers: the CPU use, the wanted Pods, and the Pods that are really there.',
    },
  },
  'm14-l03-finalizer-hold': {
    label: 'Follow a deletion that has to wait',
    scope: 'You delete a ConfigMap, but it has a finalizer: a note that says, “wait, there is still something to do”. See what happens to it.',
    model: 'In the lab, nothing is behind this note, so you may remove it by hand. In real life, a program does its work first and then removes its own note.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 320, y: 53 },
      config: { kind: 'object', label: 'ConfigMap m14', area: 'Has a finalizer', x: 528, y: 53 },
      operator: { kind: 'control', label: 'You', area: 'Remove the finalizer', x: 320, y: 166 },
    },
    events: [
      {
        id: 'request-deletion', title: 'You ask to delete it', from: 'cli', to: 'api',
        detail: 'The API server says yes and writes the date into the object. But it does not remove it yet.',
        field: 'Your request', before: 'Sent', after: 'Accepted, but the finalizer is still there',
      },
      {
        id: 'read-pending-deletion', title: 'It is still there', from: 'api', to: 'config',
        detail: 'kubectl get still shows the ConfigMap. The date says that it should go. The finalizer says what it is waiting for.',
        field: 'ConfigMap', before: 'No date, with a finalizer', after: 'With a date and a finalizer',
      },
      {
        id: 'release-verified-lab-marker', title: 'Cross out the note', from: 'operator', to: 'api',
        detail: 'You remove the finalizer. This is safe here, because nothing outside the cluster belongs to this ConfigMap.',
        field: 'What holds it back', before: 'labs.kv.example/hold', after: 'Nothing',
      },
      {
        id: 'confirm-object-disappears', title: 'Now it is gone', from: 'api', to: 'cli',
        detail: 'Without a finalizer, the API server removes it at once.',
        field: 'kubectl get configmap m14', before: 'Shows it, with a date', after: '404 Not Found',
      },
    ],
    lab: {
      href: '/labs/m14/', label: 'Try the finalizer in the lab',
      question: 'An object does not go away, and you do not know its finalizer. What do you do before you remove it?',
      answer: 'Find out which program wrote it, and what it still wants to clean up. If you remove the note too early, something may stay behind that nobody knows about, and that may cost money.',
      check: 'After the delete, read deletionTimestamp and finalizers. Then remove the finalizer, and look again.',
    },
  },
  'm06-l03-startup': {
    label: 'Follow an app that crashes',
    scope: 'A Pod starts, but its app stops again and again. See how you find the reason, and how you repair it.',
    model: 'The app stops on purpose, because a setting is missing. The waiting times are shortened.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 166 },
      deployment: { kind: 'object', label: 'Deployment', area: 'Pod template', x: 112, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'Starts it again', x: 320, y: 166 },
      replica: { kind: 'object', label: 'ReplicaSet', area: 'Creates Pods', x: 320, y: 53 },
      process: { kind: 'pod', label: 'The app', area: 'Needs APP_CONFIG', x: 528, y: 166 },
      pod: { kind: 'pod', label: 'Pod', area: 'What kubectl shows', x: 528, y: 53 },
    },
    events: [
      {
        id: 'start-app', title: 'The app starts', from: 'kubelet', to: 'process',
        detail: 'The image is there, and the container starts. The first thing the app does is look for APP_CONFIG.',
        field: 'The app', before: 'Not started', after: 'Looks for its settings',
      },
      {
        id: 'record-startup-exit', title: 'It gives up', from: 'process', to: 'kubelet',
        detail: 'APP_CONFIG is missing. The app writes one sentence into its log and stops with the code 1.',
        field: 'How it ended last time', before: 'It never ran before', after: 'Error, exit code 1',
      },
      {
        id: 'delay-next-restart', title: 'Try again, but slowly', from: 'kubelet', to: 'pod',
        detail: 'The kubelet starts it again, and it stops again. After each crash, the kubelet waits a little longer. This waiting is called CrashLoopBackOff.',
        field: 'What kubectl shows', before: 'Error', after: 'CrashLoopBackOff',
      },
      {
        id: 'read-previous-logs', title: 'Read its last words', from: 'cli', to: 'kubelet',
        detail: 'CrashLoopBackOff only says that it keeps crashing. The reason is in the log of the container that has died. You get it with kubectl logs --previous.',
        field: 'What you know', before: 'CrashLoopBackOff, exit code 1', after: 'APP_CONFIG is required',
      },
      {
        id: 'correct-pod-template', title: 'Add the setting', from: 'cli', to: 'deployment',
        detail: 'You write the missing setting into the Deployment, with kubectl set env. The Deployment then makes a new Pod.',
        field: 'APP_CONFIG in the Deployment', before: 'Missing', after: 'ready',
      },
      {
        id: 'replacement-ready', title: 'The new Pod works', from: 'replica', to: 'pod',
        detail: 'The app finds its setting and keeps running. The Pod becomes Ready.',
        field: 'Available Pods', before: '0', after: '1',
      },
    ],
    lab: {
      href: '#practice-reproduce-a-crash-loop', label: 'Let an app crash and repair it',
      question: 'Next week you see CrashLoopBackOff again. Do you know what is wrong?',
      answer: 'Not yet. It only means that something keeps crashing. Read the log of the last container to find out why.',
      check: 'Read the exit code and the previous log. Then compare the name of the Pod before and after the repair.',
    },
  },
  'm09-l02-binding': {
    label: 'Find out why a claim is Pending',
    scope: 'Two claims are Pending. One is healthy and only waits. The other one will wait for ever. See the difference.',
    model: 'This is the class standard of kind, which waits for a Pod before it makes a volume. Other classes can make it at once.',
    actors: {
      class: { kind: 'object', label: 'StorageClass', area: 'standard', x: 112, y: 53 },
      claim: { kind: 'object', label: 'Claim', area: 'Asks for storage', x: 320, y: 53 },
      consumer: { kind: 'pod', label: 'Pod', area: 'report-reader', x: 528, y: 166 },
      scheduler: { kind: 'control', label: 'Scheduler', area: 'Chooses a worker', x: 528, y: 53 },
      volume: { kind: 'storage', label: 'Volume', area: 'On one worker', x: 112, y: 166 },
      provisioner: { kind: 'control', label: 'Provisioner', area: 'Makes volumes', x: 320, y: 166 },
    },
    events: [
      {
        id: 'wait-for-consumer', title: 'Waiting is normal', from: 'class', to: 'claim',
        detail: 'The claim report-data uses the class standard. This class waits until a Pod needs the volume, because only then does it know which node is right.',
        field: 'The claim', before: 'New', after: 'Pending / WaitForFirstConsumer',
      },
      {
        id: 'create-report-pod', title: 'A Pod needs it', from: 'consumer', to: 'scheduler',
        detail: 'The Pod report-reader uses the claim. Now the scheduler can look for a node for both.',
        field: 'Who needs report-data', before: 'Nobody', after: 'report-reader',
      },
      {
        id: 'select-node-for-provisioning', title: 'Choose a node', from: 'scheduler', to: 'claim',
        detail: 'The scheduler chooses a worker and writes its name on the claim. The volume should be made there.',
        field: 'Node on the claim', before: 'None', after: 'The chosen worker',
      },
      {
        id: 'bind-volume', title: 'Make the volume', from: 'provisioner', to: 'volume',
        detail: 'The provisioner makes a volume on this worker. The claim and the volume now belong together.',
        field: 'Claim / volume', before: 'Pending / none', after: 'Bound / a new local volume',
      },
      {
        id: 'run-with-mounted-volume', title: 'Start the Pod', from: 'scheduler', to: 'consumer',
        detail: 'The Pod starts on the same worker, and finds the volume at /data.',
        field: 'The Pod', before: 'Waits for its storage', after: 'Ready, with /data',
      },
      {
        id: 'compare-missing-class', title: 'This one waits for ever', from: 'claim', to: 'class',
        detail: 'The claim p03 asks for a class with the name p03-missing. There is no such class, so nobody will ever make a volume. You have to correct the name.',
        field: 'Two claims that are Pending', before: 'standard: waits for a Pod', after: 'p03-missing: this class does not exist',
      },
    ],
    lab: {
      href: '/labs/p03/', label: 'Repair the claim with the wrong class',
      question: 'A claim is Pending. How do you find out if you have to do something?',
      answer: 'Read its events. “Waiting for first consumer” is fine: it only needs a Pod. If the class does not exist, you have to correct it.',
      check: 'Compare kubectl describe pvc with the list from kubectl get storageclass.',
    },
  },
  'm14-l02-apply-owners': {
    label: 'Follow two people who change the same field',
    scope: 'A Git tool and a person both use server-side apply for the same field of a ConfigMap. First they want different values, then the same.',
    model: 'You only see who owns the field data.release. The API server keeps such a list for every field.',
    actors: {
      git: { kind: 'actor', label: 'Git tool', area: 'kv-gitops', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Knows the owners', x: 320, y: 53 },
      human: { kind: 'actor', label: 'A person', area: 'kv-human', x: 528, y: 53 },
      config: { kind: 'object', label: 'ConfigMap', area: 'm14-ownership', x: 320, y: 166 },
    },
    events: [
      {
        id: 'apply-git-value', title: 'The Git tool writes first', from: 'git', to: 'api',
        detail: 'kv-gitops creates the ConfigMap with release: git-declared. The API server notes who wrote this field.',
        field: 'Value / owner', before: 'No ConfigMap', after: 'git-declared / kv-gitops',
      },
      {
        id: 'apply-different-value', title: 'A person wants something else', from: 'human', to: 'api',
        detail: 'kv-human wants human-declared in the same field. But the field belongs to kv-gitops.',
        field: 'Value now / value that is wanted', before: 'git-declared', after: 'human-declared',
      },
      {
        id: 'reject-conflicting-value', title: 'The API server says no', from: 'api', to: 'human',
        detail: 'It answers with a conflict, and says who owns the field. Nothing is changed.',
        field: 'Answer / value now', before: 'Not answered / git-declared', after: '409 Conflict / git-declared',
      },
      {
        id: 'apply-agreed-value', title: 'Agree on one value', from: 'human', to: 'api',
        detail: 'Now kv-human applies the file with the same value as kv-gitops. There is nothing to fight about.',
        field: 'Value that kv-human wants', before: 'human-declared', after: 'git-declared',
      },
      {
        id: 'inspect-shared-ownership', title: 'Now both own it', from: 'api', to: 'config',
        detail: 'The field has two owners. If one of them wants another value later, there will be a conflict again.',
        field: 'Owners of data.release', before: 'kv-gitops', after: 'kv-gitops and kv-human',
      },
    ],
    lab: {
      href: '#practice-capture-a-conflict-instead-of-suppressing-it', label: 'Make such a conflict yourself',
      question: 'Your apply was refused. How do you know that really nothing was changed?',
      answer: 'Look at the value in the cluster and at its owner. Both are the same as before.',
      check: 'Use kubectl get with --show-managed-fields, once before the conflict and once after both agree.',
    },
  },
  'm04-l03-config': {
    label: 'Follow a changed ConfigMap',
    scope: 'A container gets one setting as an environment variable, and one as a file. You change both in the ConfigMap. See which one arrives.',
    model: 'In real life, the file needs up to a minute or so. And the app has to read the file again.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      config: { kind: 'object', label: 'ConfigMap', area: 'application-settings', x: 320, y: 53 },
      kubelet: { kind: 'control', label: 'Kubelet', area: 'On the node', x: 320, y: 166 },
      file: { kind: 'object', label: 'File', area: 'settings.ini', x: 528, y: 166 },
      env: { kind: 'object', label: 'Variable', area: 'MODE', x: 112, y: 166 },
    },
    events: [
      {
        id: 'read-original-config', title: 'The container starts', from: 'kubelet', to: 'env',
        detail: 'It gets MODE as a variable, and the file settings.ini from the volume. Both are from the same ConfigMap.',
        field: 'Variable / file', before: 'Not started', after: 'MODE=training / color=blue',
      },
      {
        id: 'patch-configmap', title: 'You change both', from: 'cli', to: 'config',
        detail: 'The ConfigMap has new values. The container does not know it yet.',
        field: 'In the ConfigMap', before: 'training / blue', after: 'review / green',
      },
      {
        id: 'refresh-projection', title: 'The file is new, the variable is not', from: 'kubelet', to: 'file',
        detail: 'After a while, the kubelet replaces the file. But a running process keeps the variables that it got at the start.',
        field: 'What the container sees', before: 'MODE=training / color=blue', after: 'MODE=training / color=green',
      },
      {
        id: 'read-replacement-environment', title: 'Only a new container gets the new variable', from: 'kubelet', to: 'env',
        detail: 'You replace the Pod. The new container starts with the value from today.',
        field: 'MODE', before: 'training', after: 'review',
      },
    ],
    lab: {
      href: '#practice-predict-configuration-refresh', label: 'Watch both values in the lab',
      question: 'The app reads settings.ini once more. Does MODE change now?',
      answer: 'No. The file and the variable are two different things. The variable stays until the container starts again.',
      check: 'Compare printenv MODE and cat settings.ini before the change, after a minute, and in the new Pod.',
    },
  },
  'm12-l03-metrics-pipeline': {
    label: 'Follow one number',
    scope: 'An app counts its requests. See how this number gets into Prometheus. Then the way to the app is cut, and you see how Prometheus tells you.',
    model: 'The app in the lab always says 42. In real life the number grows.',
    actors: {
      app: { kind: 'pod', label: 'The app', area: 'GET /metrics', x: 112, y: 53 },
      scrape: { kind: 'control', label: 'Prometheus', area: 'Asks every few seconds', x: 320, y: 53 },
      storage: { kind: 'storage', label: 'Its memory', area: 'Numbers with a time', x: 528, y: 53 },
      query: { kind: 'actor', label: 'You', area: 'Ask Prometheus', x: 528, y: 166 },
    },
    events: [
      {
        id: 'scrape-endpoint', title: 'Ask the app', from: 'scrape', to: 'app',
        detail: 'Every few seconds, Prometheus asks the app for the page /metrics. The number is on this page.',
        field: 'Answer of the app', before: 'Not asked yet', after: 'app_requests_total 42',
      },
      {
        id: 'store-sample', title: 'Write it down', from: 'scrape', to: 'storage',
        detail: 'Prometheus saves the number and the time. It also saves up=1, which means: I could reach the app.',
        field: 'Saved', before: 'Nothing', after: 'app_requests_total=42 / up=1',
      },
      {
        id: 'query-sample', title: 'Ask Prometheus', from: 'storage', to: 'query',
        detail: 'Your question is answered from what Prometheus has saved. The app does not notice it.',
        field: 'Answer to your question', before: 'app_requests_total?', after: '42',
      },
      {
        id: 'record-scrape-failure', title: 'The way is cut', from: 'scrape', to: 'storage',
        detail: 'The Service of the app is gone. Prometheus cannot reach the app any more, and saves up=0.',
        field: 'up for this app', before: '1', after: '0',
      },
    ],
    lab: {
      href: '#practice-follow-one-metric', label: 'Follow the number yourself',
      question: 'You see up=0. How many requests did the app handle?',
      answer: 'You do not know. It only says that Prometheus could not reach the app. Maybe the app is working well.',
      check: 'Ask for the number first. Then delete the Service of the app, wait a little, and ask for up.',
    },
  },
  'm18-l01-etcd-quorum': {
    label: 'See when etcd stops saving',
    scope: 'etcd runs on three machines. Two of them stop, one after the other, and then one comes back. After each step, you try to save something.',
    model: 'These are three containers of kind. The short breaks in which etcd chooses a new leader are not shown.',
    actors: {
      client: { kind: 'actor', label: 'kubectl', area: 'Creates a ConfigMap', x: 112, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Asks etcd to save it', x: 320, y: 53 },
      a: { kind: 'storage', label: 'etcd A', area: 'Always there', x: 528, y: 53 },
      c: { kind: 'storage', label: 'etcd C', area: 'Stops first', x: 528, y: 166 },
      b: { kind: 'storage', label: 'etcd B', area: 'Stops second', x: 320, y: 166 },
    },
    events: [
      {
        id: 'write-with-three-voters', title: 'All three are there', from: 'client', to: 'api',
        detail: 'You create a ConfigMap. More than half of the members write it down, so it is saved.',
        field: 'Members / saving', before: '3 of 3 / not tried', after: '3 of 3 / works',
      },
      {
        id: 'stop-first-voter', title: 'One is gone', from: 'a', to: 'b',
        detail: 'Two of three are still more than half. You notice nothing.',
        field: 'Members / saving', before: '3 of 3 / works', after: '2 of 3 / works',
      },
      {
        id: 'lose-majority', title: 'Two are gone', from: 'api', to: 'a',
        detail: 'The last member is alone. One of three is not more than half, so it saves nothing. You get an error, or no answer.',
        field: 'Members / saving', before: '2 of 3 / works', after: '1 of 3 / fails',
      },
      {
        id: 'restore-majority', title: 'One comes back', from: 'b', to: 'a',
        detail: 'It still has its data. Two of three can agree again, and saving works.',
        field: 'Members / saving', before: '1 of 3 / fails', after: '2 of 3 / works',
      },
    ],
    lab: {
      href: '#practice-test-quorum-in-disposable-kind', label: 'Switch off members yourself',
      question: 'Two of the three members are gone. Does one member count as “all that are left”, so that it may decide alone?',
      answer: 'No. etcd always counts all three members, also those that are down. It needs two.',
      check: 'Create a ConfigMap with one member down, with two down, and after one is back.',
    },
  },
  'm01-l03-port-path': {
    label: 'Follow a request into a container',
    scope: 'You open a web page on your laptop, and nginx in a container answers. See which port belongs to whom.',
    model: 'The port is only open on your own machine. How Docker does it inside is a little different on every system.',
    actors: {
      client: { kind: 'actor', label: 'curl', area: 'Your laptop', x: 112, y: 53 },
      host: { kind: 'service', label: 'Door on your laptop', area: '127.0.0.1:8080', x: 320, y: 53 },
      docker: { kind: 'control', label: 'Docker', area: 'Passes it on', x: 320, y: 166 },
      web: { kind: 'pod', label: 'nginx', area: 'Port 80 in a container', x: 528, y: 166 },
    },
    events: [
      {
        id: 'publish-host-port', title: 'Open a door on your laptop', from: 'client', to: 'host',
        detail: 'docker run starts nginx and opens port 8080 on your laptop. Inside the container, nginx listens at port 80.',
        field: 'The door', before: 'None', after: '127.0.0.1:8080 → port 80 in the container',
      },
      {
        id: 'forward-to-container', title: 'Docker passes it on', from: 'docker', to: 'web',
        detail: 'curl calls port 8080. Docker takes the connection and passes it on to port 80 in the container.',
        field: 'Where the connection goes', before: '127.0.0.1:8080', after: 'Port 80 in the container',
      },
      {
        id: 'return-http-response', title: 'nginx answers', from: 'web', to: 'docker',
        detail: 'You get the welcome page. If you ask for a page that does not exist, nginx answers too, with 404.',
        field: 'Answer', before: 'GET / → 200 OK', after: 'GET /does-not-exist → 404 Not Found',
      },
      {
        id: 'release-host-port', title: 'Stop the container', from: 'client', to: 'host',
        detail: 'The door is closed with it. Now nobody is listening at port 8080.',
        field: 'Your request', before: 'An answer from nginx', after: 'Connection refused',
      },
    ],
    lab: {
      href: '#walkthrough-publish-a-local-training-port',
      label: 'Open such a door yourself',
      question: 'curl shows an HTTP 404. Did you reach a web server?',
      answer: 'Yes. Somebody had to read your request to tell you that this page does not exist.',
      check: 'Ask for both pages, then stop the container and ask again.',
    },
  },
  'm03-l03-context': {
    label: 'See where a command goes',
    scope: 'Two namespaces both have a ConfigMap with the name catalog. See which one kubectl reads, and how you ask for the other one.',
    model: 'Both are in the same cluster. The exercise uses a copy of your kubeconfig, so your own settings stay as they are.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 112, y: 53 },
      cfg: { kind: 'object', label: 'Your context', area: 'kind-kv-lab', x: 320, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Same cluster', x: 528, y: 53 },
      a: { kind: 'object', label: 'kv-context-a', area: 'catalog = blue', x: 320, y: 166 },
      b: { kind: 'object', label: 'kv-context-b', area: 'catalog = green', x: 528, y: 166 },
    },
    events: [
      {
        id: 'choose-lab-context', title: 'Read the address book', from: 'cli', to: 'cfg',
        detail: 'kubectl looks into your kubeconfig. The context says which cluster, which user, and which namespace if you do not name one.',
        field: 'Where the command goes', before: 'Not known', after: 'kind-kv-lab, namespace kv-context-a',
      },
      {
        id: 'lookup-context-namespace', title: 'Use the normal namespace', from: 'cfg', to: 'a',
        detail: 'You do not name a namespace, so kubectl reads the ConfigMap in kv-context-a.',
        field: 'Namespace / value', before: 'kv-context-a / not read', after: 'kv-context-a / blue',
      },
      {
        id: 'override-namespace', title: 'Ask for another one, once', from: 'api', to: 'b',
        detail: 'With --namespace, this one command goes to kv-context-b. The ConfigMap there has the same name and another value.',
        field: 'Namespace / value', before: 'kv-context-a / blue', after: 'kv-context-b / green',
      },
      {
        id: 'check-default-again', title: 'The next command is normal again', from: 'cli', to: 'cfg',
        detail: 'Without --namespace, kubectl goes back to kv-context-a. The option was only for one command.',
        field: 'Normal namespace', before: 'kv-context-a', after: 'kv-context-a',
      },
    ],
    lab: {
      href: '#practice-compare-two-namespaces',
      label: 'Read both ConfigMaps yourself',
      question: 'You used --namespace once. Where does your next command go?',
      answer: 'To the namespace in your context, as always. The option is only for the command where you wrote it.',
      check: 'Read the value without the option, with it, and without it again.',
    },
  },
  'm15-l03-lease-election': {
    label: 'Follow the change of the boss',
    scope: 'Two controllers want to be the boss, but only one may work. The boss signs a sheet, the Lease, every few seconds. Then it stops signing.',
    model: 'Both run on the same computer, so they have the same clock. The times are examples.',
    actors: {
      a: { kind: 'control', label: 'Controller A', area: 'The boss at first', x: 112, y: 53 },
      lease: { kind: 'object', label: 'Lease', area: 'The sheet to sign', x: 320, y: 53 },
      b: { kind: 'control', label: 'Controller B', area: 'Waits for its chance', x: 528, y: 53 },
      read: { kind: 'actor', label: 'kubectl', area: 'Shows you the sheet', x: 320, y: 166 },
    },
    events: [
      {
        id: 'observe-leader-renewal', title: 'The boss signs again and again', from: 'a', to: 'lease',
        detail: 'Controller A is on the sheet. With every signature, the time on it becomes newer.',
        field: 'The sheet', before: 'A, earlier time', after: 'A, later time',
      },
      {
        id: 'stop-renewing', title: 'No new signature', from: 'a', to: 'lease',
        detail: 'Controller A stops. Its name is still on the sheet. Controller B waits until the time is over.',
        field: 'The sheet', before: 'New signatures', after: 'The time stands still',
      },
      {
        id: 'transfer-scheduler-lease', title: 'B takes over', from: 'b', to: 'lease',
        detail: 'The time is over, and B writes its own name on the sheet. The API server accepts it only if nobody else was faster.',
        field: 'Name on the sheet', before: 'Controller A', after: 'Controller B',
      },
      {
        id: 'verify-new-renewal', title: 'B signs now', from: 'lease', to: 'read',
        detail: 'You see the new name, and the time moves again. So B is not only on the sheet, it is really working.',
        field: 'What you see', before: 'A new name', after: 'A new name, and new signatures',
      },
    ],
    lab: {
      href: '#practice-observe-a-live-lease-handoff',
      label: 'Watch the change of the boss',
      question: 'The time on the sheet stands still. Is there already a new boss?',
      answer: 'Not yet. The old name can stay there for a while. Wait for the new name, and then for a new signature.',
      check: 'Note holderIdentity, leaseTransitions and renewTime, before A stops and after B has taken over.',
    },
  },
  'm17-l01-cpu-memory-boundary': {
    label: 'Compare the two limits',
    scope: 'Two Pods reach their limits: one the limit for CPU, the other one the limit for memory. See why one only becomes slow, and the other one is stopped.',
    model: 'Both Pods are very simple. The Pod for memory is not started again, so that you can look at it in peace.',
    actors: {
      cli: { kind: 'actor', label: 'kubectl', area: 'Shows you the Pods', x: 112, y: 53 },
      quota: { kind: 'object', label: 'CPU limit', area: 'A twentieth of a core', x: 320, y: 53 },
      busy: { kind: 'pod', label: 'Pod slow', area: 'Wants a full core', x: 528, y: 53 },
      kernel: { kind: 'control', label: 'Linux kernel', area: 'Watches the limits', x: 320, y: 166 },
      mem: { kind: 'pod', label: 'Pod greedy', area: '32 MiB memory limit', x: 528, y: 166 },
    },
    events: [
      {
        id: 'consume-cpu-quota', title: 'Too much CPU', from: 'quota', to: 'busy',
        detail: 'The Pod has used up its CPU time for this moment. So it has to wait for the next one. This happens many times each second.',
        field: 'The Pod slow', before: 'Working', after: 'Waiting for its next turn',
      },
      {
        id: 'read-throttle-count', title: 'It is slow, but alive', from: 'kernel', to: 'busy',
        detail: 'The Pod keeps running. Each time it has to wait, a counter in the file cpu.stat goes up.',
        field: 'State / nr_throttled', before: 'Running / a number', after: 'Running / a higher number',
      },
      {
        id: 'enforce-memory-limit', title: 'Too much memory', from: 'kernel', to: 'mem',
        detail: 'You can wait for CPU, but not for memory. When the Pod wants more than its limit, the kernel stops it.',
        field: 'The Pod greedy', before: 'Running', after: 'Terminated / OOMKilled',
      },
      {
        id: 'compare-limit-results', title: 'Slow or dead', from: 'cli', to: 'quota',
        detail: 'Too much CPU makes a Pod slow. Too much memory ends it.',
        field: 'What you see at the limit', before: 'CPU: Running, and nr_throttled goes up', after: 'Memory: OOMKilled, and the Pod is Failed',
      },
    ],
    lab: {
      href: '#practice-explain-the-observed-termination',
      label: 'Compare both Pods yourself',
      question: 'A Pod is running but slow, and nr_throttled goes up. Which limit is it?',
      answer: 'The one for CPU. With the one for memory, the container would be stopped, with the reason OOMKilled.',
      check: 'Read cpu.stat twice, and look at the state of the Pod that was stopped.',
    },
  },
  'm19-l01-gitops-loop': {
    label: 'Follow the repair of a change by hand',
    scope: 'In an emergency, somebody changed a setting directly in the cluster. The file in Git still says something else. See how the two become the same again.',
    model: 'In the lab, you play the GitOps tool yourself. A real one compares every few minutes, and repairs only if you allow it.',
    actors: {
      git: { kind: 'object', label: 'The file', area: 'resources.yaml', x: 112, y: 53 },
      compare: { kind: 'control', label: 'You compare', area: 'File and cluster', x: 320, y: 53 },
      api: { kind: 'control', label: 'API server', area: 'Control plane', x: 528, y: 53 },
      manual: { kind: 'actor', label: 'Somebody', area: 'Changes it by hand', x: 528, y: 166 },
      live: { kind: 'object', label: 'ConfigMap m19', area: 'In the cluster', x: 320, y: 166 },
    },
    events: [
      {
        id: 'declare-git-value', title: 'The file decides', from: 'git', to: 'compare',
        detail: 'The file says release: git-declared. You apply it, and the cluster says the same.',
        field: 'File / cluster', before: 'git-declared / nothing yet', after: 'git-declared / git-declared',
      },
      {
        id: 'edit-live-setting', title: 'Somebody changes the cluster', from: 'manual', to: 'api',
        detail: 'One quick command, and the cluster says manual-drift. Nobody has changed the file.',
        field: 'In the cluster', before: 'git-declared', after: 'manual-drift',
      },
      {
        id: 'detect-live-drift', title: 'Compare the two', from: 'compare', to: 'api',
        detail: 'Now the file and the cluster are different. This is called drift. To notice it is one thing, to repair it is another.',
        field: 'File / cluster', before: 'git-declared / git-declared', after: 'git-declared / manual-drift',
      },
      {
        id: 'reconcile-declared-value', title: 'Apply the file again', from: 'api', to: 'live',
        detail: 'You apply the file and take the field over. After that, both say the same again.',
        field: 'In the cluster', before: 'manual-drift', after: 'git-declared',
      },
    ],
    lab: {
      href: '/labs/m19/',
      label: 'Find and repair the change in the lab',
      question: 'kubectl diff shows a difference. Is it repaired now?',
      answer: 'No. It only shows the difference. Somebody, or a tool, still has to apply the file.',
      check: 'Read data.release after the change by hand, and again after you have applied the file.',
    },
  },
  'm20-l01-stateless-recovery': {
    label: 'Follow the repair from start to end',
    scope: 'A guest says: I cannot get in. See how you find the reason, repair only that, and prove that the guest gets in again.',
    model: 'The names are those of the lab. The short waiting times are not shown.',
    actors: {
      client: { kind: 'pod', label: 'Client', area: 'm20-client', x: 112, y: 53 },
      service: { kind: 'service', label: 'Service', area: 'm20-web', x: 320, y: 53 },
      slices: { kind: 'object', label: 'EndpointSlice', area: 'Who is behind it?', x: 528, y: 53 },
      cli: { kind: 'actor', label: 'kubectl', area: 'Your terminal', x: 320, y: 166 },
      pods: { kind: 'pod', label: 'Web Pods', area: 'app=m20-web', x: 528, y: 166 },
    },
    events: [
      {
        id: 'confirm-client-failure', title: 'First, see it yourself', from: 'client', to: 'service',
        detail: 'You send the same request as the client, and it fails. But both Pods of the app are Ready.',
        field: 'Pods / request', before: '2 Ready / not tested', after: '2 Ready / fails',
      },
      {
        id: 'compare-selector-and-labels', title: 'Compare the labels', from: 'service', to: 'slices',
        detail: 'The Service looks for app=broken-selector. The Pods have the label app=m20-web. So nobody is behind the Service.',
        field: 'Selector / Pods behind it', before: 'Not checked', after: 'app=broken-selector / 0',
      },
      {
        id: 'repair-service-selector', title: 'Repair only this', from: 'cli', to: 'service',
        detail: 'You correct the selector of the Service. The Pods are healthy, so you leave them alone.',
        field: 'Selector', before: 'app=broken-selector', after: 'app=m20-web',
      },
      {
        id: 'observe-endpoints-return', title: 'The Pods are found', from: 'slices', to: 'pods',
        detail: 'The controller finds two Pods that fit, and writes their addresses into the EndpointSlice.',
        field: 'Pods behind the Service', before: '0', after: '2',
      },
      {
        id: 'verify-client-recovery', title: 'Ask as the guest again', from: 'client', to: 'service',
        detail: 'The same client sends the same request, and gets the page. Only this proves that the guest gets in.',
        field: 'Request from the same client', before: 'Fails', after: '200 OK from m20-web',
      },
    ],
    lab: {
      href: '/labs/m20-stateless/',
      label: 'Repair this shop in the lab',
      question: 'What is the best proof that the guests can get in again?',
      answer: 'The same request from the same client works. A full EndpointSlice is a good sign, but it is only one part of the way.',
      check: 'Keep four things: the first failed request, the wrong selector, the new endpoints, and the request that works.',
    },
  },
};

export function getEventTrace(id: string) {
  return traces[id];
}
