import {
  blocked, component, diagnose, explainAndFinish, finish, linked, machine, object, picture, pod, setup, solve, storage, terminal, works,
  type LabGuides,
} from './format';
import { servicePath } from './foundations';

const children = (config: 'ready' | 'failed' | 'active' | 'idle', deployment: string, name = 'm16') => picture([
  object('webapp', `WebApp ${name}`, 'Your own kind of object', 'active'),
  component('reconciler', 'Reconciler', 'A small Python program', 'active'),
  object('deployment', `Deployment ${name}`, deployment, 'ready'),
  object('config', `ConfigMap ${name}`, config === 'failed' ? 'Deleted' : 'Holds the web page', config),
], works('webapp', 'reconciler', 'is read by'), works('reconciler', 'deployment'), (config === 'failed' ? blocked : works)('reconciler', 'config'));

const drift = (value: 'git-declared' | 'manual-drift', restoring = false) => picture([
  terminal('gitops', 'kv-gitops', 'Declares git-declared', restoring ? 'active' : 'idle'),
  terminal('hand', 'Manual edit', 'Wrote manual-drift', value === 'manual-drift' ? 'warning' : 'idle'),
  object('config', 'ConfigMap m19', `Now says ${value}`, value === 'git-declared' ? 'ready' : 'warning'),
], (value === 'git-declared' ? works : linked)('gitops', 'config'), (value === 'manual-drift' ? works : linked)('hand', 'config'));

const files = (volume: string, state: Parameters<typeof storage>[3], podName = 'm20-data', restoring = false) => picture([
  terminal('backup', 'Your backup', 'orders.csv, 19 bytes', restoring ? 'active' : 'idle'),
  pod('pod', podName, 'Mounts /data'),
  storage('volume', 'PVC m20', volume, state),
], ...(restoring ? [works('backup', 'pod', 'copy back')] : []), works('pod', 'volume', 'uses'));

type Machine = 'empty' | 'ready' | 'waiting' | 'broken';
const machineText: Record<Machine, [string, 'idle' | 'ready' | 'warning' | 'failed']> = {
  empty: ['Linux and tools, no cluster', 'idle'], waiting: ['Joined, but not Ready', 'warning'], ready: ['Ready', 'ready'], broken: ['Does not answer', 'failed'],
};
const building = (control: Machine, worker: Machine, network = false) => picture([
  machine('control', 'kv-build-control-plane', ...machineText[control]),
  machine('worker', 'kv-build-worker', ...machineText[worker]),
  machine('spare', 'kv-build-worker2', 'Spare machine'),
  ...(network ? [component('network', 'Pod network', 'Connects the machines', 'ready')] : []),
], ...(worker !== 'empty' ? [works('worker', 'control', 'joined')] : []), ...(network ? [linked('network', 'control')] : []));

const wrongDoor = (fixed: boolean, known = true) => picture([
  terminal('you', 'kubectl', fixed ? 'Gets an answer' : 'connection refused', fixed ? 'ready' : 'failed'),
  component('api', 'API server', fixed ? 'Calls port 2379' : known ? 'Calls port 2378' : 'Starts and stops', fixed ? 'ready' : 'failed'),
  storage('etcd', 'etcd', 'Listens at port 2379', 'ready'),
  component('kubelet', 'kubelet', 'Starts what is in the folder', 'ready'),
], (fixed ? works : blocked)('you', 'api'), (fixed ? works : blocked)('api', 'etcd'), works('kubelet', 'api', 'starts'));

const requests = (state: 'new' | 'read' | 'signed') => picture([
  object('asha', 'CSR m29-asha', state === 'new' ? 'Pending' : state === 'read' ? 'Group bakers' : 'Approved', state === 'signed' ? 'ready' : 'idle'),
  object('helper', 'CSR m29-helper', state === 'new' ? 'Pending' : state === 'read' ? 'Group kubeadm:cluster-admins' : 'Denied', state === 'new' ? 'idle' : state === 'read' ? 'warning' : 'failed'),
  component('ca', 'Certificate authority', 'Signs what you approve', state === 'signed' ? 'active' : 'idle'),
], ...(state === 'signed' ? [works('ca', 'asha', 'signs'), blocked('ca', 'helper')] : [linked('asha', 'ca'), linked('helper', 'ca')]));

const kubeletDoor = (state: 'unknown' | 'open' | 'closed') => picture([
  terminal('stranger', 'A stranger', 'Has no certificate', state === 'open' ? 'warning' : 'idle'),
  component('one', 'kubelet on kv-lab-worker', state === 'unknown' ? 'Port 10250' : 'Answers 401', state === 'unknown' ? 'idle' : 'ready'),
  component('two', 'kubelet on kv-lab-worker2', state === 'unknown' ? 'Port 10250' : state === 'open' ? 'Answers 200' : 'Answers 401', state === 'open' ? 'failed' : state === 'closed' ? 'ready' : 'idle'),
], (state === 'unknown' ? linked : blocked)('stranger', 'one'), (state === 'unknown' ? linked : state === 'open' ? works : blocked)('stranger', 'two'));

const intruder = (state: 'hidden' | 'found' | 'alone') => picture([
  pod('menu', '2 × m30-menu', 'Healthy', 'ready'), pod('orders', '2 × m30-orders', 'Healthy', 'ready'),
  pod('stock', state === 'alone' ? '2 × m30-stock' : 'm30-stock', 'Healthy', 'ready'),
  pod('bad', state === 'hidden' ? 'Another m30-stock' : 'The infected Pod', state === 'hidden' ? 'Looks healthy too' : state === 'found' ? 'Runs /tmp/kworker' : 'In quarantine', state === 'hidden' ? 'ready' : state === 'found' ? 'failed' : 'warning'),
  component('deployment', 'Deployment m30-stock', 'Wants 2 Pods', 'active'),
], works('deployment', 'stock'), (state === 'alone' ? blocked : works)('deployment', 'bad'));

export const advancedGuides: LabGuides = {
  m14: {
    icon: 'file',
    summary: 'See two writers fight over a field, and an object that refuses to go.',
    intro: 'Two separate rules protect objects in the API. One stops writers from overwriting each other. The other holds up a deletion.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create an object with an owner', steps: setup, look: 'configmap/m14 serverside-applied',
        picture: picture([terminal('gitops', 'kv-gitops', 'Owns the message'), object('config', 'ConfigMap m14', '', 'active')], works('gitops', 'config', 'apply')),
        caption: 'The API remembers who set each field. Here that is kv-gitops.',
      },
      {
        id: 'conflict', name: 'Conflict', title: 'Let someone else write the same field', steps: diagnose(), look: 'conflict',
        picture: picture([
          terminal('gitops', 'kv-gitops', 'Owns the field'), terminal('human', 'kv-human', 'Wants another value', 'warning'), object('config', 'ConfigMap m14', 'Value unchanged'),
        ], linked('gitops', 'config'), blocked('human', 'config')),
        caption: 'The second writer is refused. The API will not quietly overwrite a field that belongs to someone else.',
      },
      {
        id: 'finalizer', name: 'Delete', title: 'Hold up a deletion, then let it go', steps: exercise => exercise.solution, look: 'deletionTimestamp',
        picture: picture([
          terminal('you', 'kubectl delete', '', 'active'), object('config', 'ConfigMap m14', 'Marked for deletion, still here', 'warning'), component('hold', 'Finalizer', 'labs.kv.example/hold', 'active'),
        ], works('you', 'config', 'asks'), linked('hold', 'config', 'holds')),
        caption: 'The object stays until its finalizer is removed. The last command removes it, and the deletion completes.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it is gone', steps: finish,
        note: 'If the object has already gone, this command can finish straight away.',
        picture: picture([component('api', 'API server', 'No ConfigMap m14', 'ready')]),
        caption: 'With the finalizer gone, the API removed the object.',
      },
    ],
  },
  m15: {
    icon: 'loop',
    summary: 'Read who holds a Lease, and apply the same file again and again.',
    intro: 'Controllers rely on two ideas: a Lease says who is in charge, and applying the same thing twice changes nothing.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create a Lease and a ConfigMap', steps: setup, look: 'lease.coordination.k8s.io/m15 created',
        picture: picture([object('lease', 'Lease m15', 'Written by hand', 'active'), object('config', 'ConfigMap m15')]),
        caption: 'This Lease is only an example. No program is renewing it.',
      },
      {
        id: 'leases', name: 'Leases', title: 'Who is in charge?', steps: diagnose(0), look: 'holderIdentity: manual-demo',
        picture: picture([
          component('leader', 'Real controller', 'Keeps renewing', 'active'), terminal('hand', 'manual-demo', 'Never renews'),
          object('real', 'Control plane Lease', 'In kube-system', 'ready'), object('lease', 'Lease m15', 'Yours'),
        ], works('leader', 'real', 'holds'), linked('hand', 'lease', 'is named in')),
        caption: 'Control plane programs renew their Leases to show that they are still in charge.',
      },
      {
        id: 'watch', name: 'Watch', title: 'Watch for changes', steps: diagnose(1), look: 'configmap/m15',
        picture: picture([terminal('you', 'kubectl --watch', 'Waits for 6 seconds', 'active'), object('config', 'ConfigMap m15', 'Nothing changes')], works('you', 'config', 'watches')),
        caption: 'The watch shows the object once, then stays quiet because nothing changes. Ending with a timeout is expected.',
      },
      {
        id: 'apply', name: 'Apply', title: 'Apply the same file twice', steps: solve(), look: 'configmap/m15 unchanged',
        picture: picture([terminal('you', 'kubectl apply', 'Same file, twice', 'active'), object('config', 'ConfigMap m15', 'Same UID, same data', 'ready')], works('you', 'config')),
        caption: 'The object already matches the file, so there is nothing to do. Controllers can safely repeat themselves too.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check the result', steps: finish, look: 'The ConfigMap, with its data intact',
        picture: picture([object('lease', 'Lease m15', 'Held by manual-demo', 'ready'), object('config', 'ConfigMap m15', 'Data unchanged', 'ready')]),
        caption: 'The Lease still names its holder, and the ConfigMap is the same object as before.',
      },
    ],
  },
  m16: {
    icon: 'loop',
    summary: 'Teach Kubernetes a new kind of object, and run the program that acts on it.',
    intro: 'Add a WebApp type to Kubernetes, then run a small controller that turns each WebApp into real objects and repairs them.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Add the new type', steps: setup, look: 'customresourcedefinition.apiextensions.k8s.io/webapps.labs.kv.example condition met',
        picture: picture([object('crd', 'CRD', 'Describes the WebApp type', 'active'), object('webapp', 'WebApp m16', 'Asks for 1 replica', 'active')], works('crd', 'webapp', 'makes possible')),
        caption: 'Kubernetes can now store WebApps, but nothing acts on them yet.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Look for anything running', steps: diagnose(), look: 'No resources found in kv-lab namespace.',
        picture: picture([object('webapp', 'WebApp m16', 'Stored', 'active'), component('reconciler', 'Reconciler', 'Not started')]),
        caption: 'There is a WebApp but no Deployment. An object in the API does nothing by itself.',
      },
      {
        id: 'reconcile', name: 'Run', title: 'Run the controller', steps: solve(0), look: 'reconciled m16 replicas=1',
        picture: children('ready', '1 replica'), caption: 'The controller reads the WebApp and creates what it needs. Running it again changes nothing.',
      },
      {
        id: 'repair', name: 'Repair', title: 'Delete a part and ask for more', steps: solve(1), look: 'reconciled m16 replicas=2',
        picture: children('active', 'Now 2 replicas'), caption: 'The controller compares what exists with what the WebApp asks for, then recreates the ConfigMap and adds a replica.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check the result', steps: finish, quiet: true,
        picture: children('ready', '2 replicas, ready'), caption: 'Both objects belong to the WebApp again, and two Pods are ready.',
      },
    ],
  },
  m17: {
    icon: 'gone',
    summary: 'A container is killed for using too much memory. Was it the node or the limit?',
    intro: 'A container fills up its memory and is killed. Find out whether the node ran out, or only the container.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Run a container that uses too much', steps: setup, look: 'reason: OOMKilled',
        picture: picture([pod('pod', 'm17-oom', 'Tries to write 128 MiB', 'failed'), object('limit', 'Memory limit', '16 MiB', 'warning')], blocked('pod', 'limit', 'goes over')),
        caption: 'The container may use 16 MiB. It asks for far more and is stopped.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Compare the Pod with the nodes', steps: diagnose(), look: 'Reason: OOMKilled, and every node Ready',
        picture: picture([pod('pod', 'm17-oom', 'OOMKilled', 'failed'), machine('node', 'Its node', 'Ready, still has memory', 'ready')], linked('pod', 'node', 'ran on')),
        caption: 'Only this container hit its limit. The node is fine.',
      },
      {
        id: 'verify', name: 'Explain', title: 'What the evidence means', steps: explainAndFinish, look: 'node/kv-lab-control-plane condition met',
        picture: picture([pod('pod', 'm17-oom', 'OOMKilled', 'failed'), machine('node', 'Its node', 'Ready', 'ready')], linked('pod', 'node', 'ran on')),
        caption: 'If the node were short of memory, you would see an eviction with its own reason and events.',
      },
    ],
  },
  m18: {
    icon: 'disk',
    summary: 'Save a copy of everything the cluster knows.',
    intro: 'etcd holds the whole state of the cluster. Take a snapshot of it and keep the file somewhere private.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create something to look for later', steps: setup, look: 'etcd-kv-lab-control-plane',
        picture: picture([object('marker', 'ConfigMap m18', 'captured-before-disaster', 'active'), storage('etcd', 'etcd', 'Holds the cluster state')], works('marker', 'etcd', 'is stored in')),
        caption: 'This ConfigMap is your marker. If a backup contains it, the backup worked.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Check that the cluster is healthy', steps: diagnose(), look: 'ok',
        picture: picture([component('api', 'API server', 'Ready', 'ready'), storage('etcd', 'etcd', 'Has the marker')], works('api', 'etcd', 'reads')),
        caption: 'The marker is there and the API answers. It is a good moment for a snapshot.',
      },
      {
        id: 'snapshot', name: 'Snapshot', title: 'Take the snapshot', steps: solve(), look: 'Snapshot contains cluster API data including Secrets; protect this file.',
        picture: picture([storage('etcd', 'etcd', 'In the cluster'), object('copy', 'Temporary copy', 'On the node, then removed'), storage('file', 'kv-lab.db', 'In a private folder on your computer', 'active')],
          works('etcd', 'copy', 'snapshot'), works('copy', 'file', 'copied out')),
        caption: 'The file includes your Secrets, so it goes to a private folder and the copy on the node is removed.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check both places', steps: finish, quiet: true,
        picture: picture([storage('file', 'kv-lab.db', 'Saved, not empty', 'ready'), machine('node', 'Control plane node', 'No copy left behind', 'ready')]),
        caption: 'You have the backup and the node does not. Next, find out whether it can be restored.',
      },
    ],
  },
  'm18-offline-restore': {
    icon: 'disk',
    summary: 'Prove the backup works by restoring it into a second cluster.',
    intro: 'A backup is only useful if it can be restored. Bring yours back in a separate cluster while the first one keeps running.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Check that you have the backup', steps: setup, quiet: true,
        note: 'You need the snapshot from the lab before this one.',
        picture: picture([storage('file', 'kv-lab.db', 'Your snapshot', 'active'), component('new', 'kv-recovery', 'Does not exist yet')]),
        caption: 'You have a snapshot, and the name kv-recovery is free.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Check the original cluster', steps: diagnose(), look: 'ok',
        picture: picture([component('old', 'kv-lab', 'Running', 'ready'), storage('file', 'kv-lab.db', 'Your snapshot')]),
        caption: 'The original is healthy, and it stays untouched the whole time.',
      },
      {
        id: 'restore', name: 'Restore', title: 'Restore into a new cluster', steps: solve(), look: 'Recovered marker visible through separate kind-kv-recovery API.',
        picture: picture([storage('file', 'kv-lab.db', 'Your snapshot', 'active'), component('new', 'kv-recovery', 'Starts from the restored data', 'active'), component('old', 'kv-lab', 'Not touched')], works('file', 'new', 'restored into')),
        caption: 'The script stops the new cluster’s etcd, restores the data, and starts it again.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Look for the marker', steps: finish, look: 'ok',
        picture: picture([component('new', 'kv-recovery', 'Has the marker', 'ready'), component('old', 'kv-lab', 'Still answers', 'ready')]),
        caption: 'The restored cluster knows about the ConfigMap you made before the snapshot. The backup works.',
      },
    ],
  },
  m19: {
    icon: 'file',
    summary: 'Someone changed a value by hand. Find it and put it back.',
    intro: 'The declared value and the live value no longer match. Find the difference, then restore it as the rightful owner.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Declare a value, then change it by hand', steps: setup, look: 'configmap/m19 patched',
        picture: drift('manual-drift'), caption: 'The file says one thing. The cluster now says another.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Find the difference', steps: diagnose(), look: '-  release: manual-drift',
        picture: drift('manual-drift'), caption: 'The diff shows the change, and managedFields shows who made it.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Put it back', steps: solve(), look: 'configmap/m19 serverside-applied',
        picture: drift('manual-drift'), caption: 'The file is the source of truth here. How would kv-gitops take the field back?',
        answer: {
          hint: 'Try it yourself first. Apply the file again as kv-gitops. You will need to take over a field that now belongs to someone else.',
          picture: drift('git-declared', true), caption: 'kv-gitops takes the field back and restores the declared value.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check the value and its owner', steps: finish, look: 'release: git-declared',
        picture: drift('git-declared'), caption: 'The live value matches the file again, and kv-gitops owns the field.',
      },
    ],
  },
  m28: {
    icon: 'node',
    summary: 'Three empty machines, one tool, and a cluster that you built yourself.',
    intro: 'Your practice cluster was ready when you got it. This time you build one yourself, in the same steps as on real machines. The machines are containers, so nothing can go wrong with your computer.',
    steps: [
      { id: 'start', name: 'Machines', title: 'Get three empty machines', steps: setup, picture: building('empty', 'empty'), caption: 'All three have Linux, a container runtime, a kubelet and kubeadm. None of them belongs to a cluster.', note: 'This takes one or two minutes.' },
      { id: 'inspect', name: 'Look', title: 'Look at an empty machine', steps: diagnose(), look: 'Nothing in there yet.', picture: building('empty', 'empty'), caption: 'The kubelet looks into the folder /etc/kubernetes/manifests. As long as it is empty, there is no control plane.' },
      { id: 'init', name: 'Init', title: 'Build the control plane', steps: solve(0), look: 'Your Kubernetes control-plane has initialized successfully!', picture: building('waiting', 'empty'), caption: 'kubeadm made the certificates and wrote four files into the folder. The kubelet started them. The node is NotReady, because it has no network.' },
      { id: 'network', name: 'Network', title: 'Install the network', steps: solve(1), look: 'node/kv-build-control-plane condition met', picture: building('ready', 'empty', true), caption: 'Kubernetes does not bring a network for Pods. You choose one, and only then is the node Ready.' },
      { id: 'join', name: 'Join', title: 'Let a worker join', steps: solve(2), look: 'This node has joined the cluster', picture: building('ready', 'waiting', true), caption: 'The token lets the worker in. The hash shows the worker that it is talking to the right cluster.' },
      { id: 'verify', name: 'Verify', title: 'Check your cluster', steps: finish, look: 'two nodes, both Ready', picture: building('ready', 'ready', true), caption: 'CoreDNS had been waiting for a network and a node. Now it is running, and your cluster works.', note: 'The last command throws the machines away. Keep them if you want to try the commands in the next lessons.' },
    ],
  },
  'm28-repair': {
    icon: 'cut',
    summary: 'kubectl gets no answer at all. Repair the control plane from the inside.',
    intro: 'When the API server is down, kubectl cannot help you. You have to go to the machine, and look at the files and the containers there.',
    steps: [
      { id: 'machines', name: 'Machines', title: 'Get the machines', steps: exercise => exercise.setup.slice(0, 1), picture: building('empty', 'empty'), caption: 'The same three empty machines as in the last lab.' },
      { id: 'build', name: 'Build', title: 'Build a cluster', steps: exercise => exercise.setup.slice(1, 2), picture: building('ready', 'ready', true), caption: 'The script does what you did by hand. This time, the cluster is only something to break.' },
      { id: 'break', name: 'Break', title: 'Let something go wrong', steps: exercise => exercise.setup.slice(2), look: 'The API of kv-build does not answer any more.', picture: wrongDoor(false, false), caption: 'Somebody changed something on the machine. From the outside, you only see that nobody answers.' },
      { id: 'inspect', name: 'Look', title: 'Which part is missing?', steps: diagnose(0), look: 'active, and a kube-apiserver that has Exited', picture: wrongDoor(false, false), caption: 'The kubelet is healthy, and so is etcd. Only the API server starts and stops, again and again.' },
      { id: 'log', name: 'Log', title: 'Read its last words', steps: diagnose(1), look: '127.0.0.1:2378: connect: connection refused', picture: wrongDoor(false), caption: 'The API server cannot reach etcd. Look closely at the number after the colon.', note: 'You read the file directly, because kubectl logs would need the API server.' },
      {
        id: 'fix', name: 'Fix', title: 'Correct one file', steps: solve(), look: 'etcd-servers=https://127.0.0.1:2378',
        picture: wrongDoor(false), caption: 'Two files should name the same port. Which one is wrong?',
        answer: { hint: 'Try it yourself first. The files are in /etc/kubernetes/manifests on the machine. Keep a copy, but not in this folder.', picture: wrongDoor(true), caption: 'You only change the file. The kubelet sees it, and starts the API server again.' },
      },
      { id: 'verify', name: 'Verify', title: 'Check the whole cluster', steps: finish, look: 'both nodes condition met', picture: wrongDoor(true), caption: 'Nothing was lost. All the data was in etcd, and etcd was healthy the whole time.' },
    ],
  },
  m29: {
    icon: 'lock',
    summary: 'Two people ask for a badge. One of them asks for far too much.',
    intro: 'Kubernetes has no list of people. Whoever holds a certificate that your cluster has signed is let in, with the name and the groups written in it. So read before you sign.',
    steps: [
      { id: 'start', name: 'Start', title: 'Let two people ask', steps: setup, look: 'm29-asha and m29-helper, both Pending', picture: requests('new'), caption: 'Two requests are on your desk. From the outside they look the same.' },
      { id: 'read', name: 'Read', title: 'Read what they ask for', steps: diagnose(), look: 'O = kubeadm:cluster-admins', picture: requests('read'), caption: 'CN is the name of the person, and O is a group. One of these groups may do everything.' },
      {
        id: 'sign', name: 'Sign', title: 'Approve one, deny the other', steps: solve(0), look: 'Approved,Issued and Denied',
        picture: requests('read'), caption: 'Which one do you sign? You cannot take a certificate back later.',
        answer: { hint: 'Try it yourself first. The command is kubectl certificate, with approve or deny.', picture: requests('signed'), caption: 'Asha gets a certificate. The helper gets none, whatever its name says.' },
      },
      {
        id: 'open', name: 'Open', title: 'Open one door for Asha', steps: solve(1), look: 'rolebinding.rbac.authorization.k8s.io/m29-bakers created',
        picture: picture([terminal('asha', 'Asha', 'Has a badge', 'ready'), object('pods', 'Pods in kv-lab', 'Locked', 'warning')], blocked('asha', 'pods')), caption: 'With her badge, Asha gets into the building. But no door inside is open yet.',
        answer: {
          hint: 'Try it yourself first. A ClusterRole for reading exists already. It is called view.',
          picture: picture([terminal('asha', 'Asha', 'Group bakers', 'ready'), object('binding', 'RoleBinding m29-bakers', 'Role view', 'active'), object('pods', 'Pods in kv-lab', 'May look', 'ready')], linked('asha', 'binding'), works('binding', 'pods')),
          caption: 'The binding is for the group. The next baker gets the same rights with a badge alone.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Put on her shoes', steps: finish, look: 'Username asha, and no for deleting Pods',
        picture: picture([terminal('asha', 'Asha', 'Group bakers', 'ready'), object('pods', 'Pods in kv-lab', 'May look, not delete', 'ready'), object('other', 'Other namespaces', 'Closed', 'failed')], works('asha', 'pods'), blocked('asha', 'other')),
        caption: 'You used only her file. So you saw exactly what she will see.',
      },
    ],
  },
  'm29-kubelet': {
    icon: 'lock',
    summary: 'All nodes are Ready, but one of them lets every stranger in.',
    intro: 'Every node has a side door: the kubelet listens at port 10250. Whoever gets through can run commands in all Pods of this node, and the API server never hears of it.',
    steps: [
      { id: 'start', name: 'Start', title: 'Let somebody forget a door', steps: setup, picture: kubeletDoor('unknown'), caption: 'All nodes are still Ready. An open door does not show up in any kubectl get.' },
      { id: 'rattle', name: 'Try', title: 'Pull every handle', steps: diagnose(0), look: 'kv-lab-worker2 200', picture: kubeletDoor('open'), caption: '401 means: show me your badge first. 200 means: come in.' },
      { id: 'compare', name: 'Compare', title: 'Compare two nodes', steps: diagnose(1), look: 'enabled: true and mode: AlwaysAllow', picture: kubeletDoor('open'), caption: 'Two settings are different. One lets people in without a name, the other lets everybody do everything.' },
      {
        id: 'fix', name: 'Fix', title: 'Close the door', steps: solve(), quiet: true,
        picture: kubeletDoor('open'), caption: 'Which two lines do you change, and who has to read them again?',
        answer: { hint: 'Try it yourself first. The file is /var/lib/kubelet/config.yaml on the node. Afterwards, restart the kubelet.', picture: kubeletDoor('closed'), caption: 'No badge, no entry. And with a badge, the kubelet asks the API server what this person may do.' },
      },
      { id: 'verify', name: 'Verify', title: 'Pull the handles again', steps: finish, look: '401 on every node', picture: kubeletDoor('closed'), caption: 'All doors are closed. The Pods on the node kept running the whole time.' },
    ],
  },
  m30: {
    icon: 'gone',
    summary: 'Six healthy Pods, and one of them works for somebody else.',
    intro: 'Your first wish will be to delete the bad Pod. But then you also delete everything that could tell you what happened. So isolate it first, and save the traces.',
    steps: [
      { id: 'start', name: 'Start', title: 'Let somebody break in', steps: setup, look: 'One of them is not.', picture: intruder('hidden'), caption: 'Three apps with two Pods each. All six are Running and Ready.' },
      { id: 'names', name: 'Names', title: 'Look at the names', steps: diagnose(0), look: './sleep 100000 in one Pod', picture: intruder('hidden'), caption: 'All of them sleep. One of them sleeps in a slightly different way.' },
      { id: 'files', name: 'Files', title: 'Look behind the names', steps: diagnose(1), look: '/tmp/kworker', picture: intruder('found'), caption: 'A program that was started from /tmp did not come with the image. Somebody put it there later.' },
      {
        id: 'isolate', name: 'Isolate', title: 'Put the lid on', steps: solve(0), look: 'seven Pods, one with quarantine=yes',
        picture: intruder('found'), caption: 'How do you stop this Pod from talking to anybody, without deleting it?',
        answer: { hint: 'Try it yourself first. Labels decide which policy fits a Pod, and which Deployment looks after it.', picture: intruder('alone'), caption: 'Without its label, the Pod no longer belongs to the Deployment, which starts a healthy one in its place.' },
      },
      {
        id: 'evidence', name: 'Traces', title: 'Save the traces', steps: solve(1), look: 'a line with /tmp/kworker',
        picture: intruder('alone'), caption: 'If the node restarts now, everything that is only in memory is lost.',
        answer: {
          hint: 'Try it yourself first. Write the output of kubectl exec into files on your computer.',
          picture: picture([pod('bad', 'The infected Pod', 'In quarantine', 'warning'), storage('evidence', 'Folder evidence', 'On your computer', 'ready')], works('bad', 'evidence', 'copy')),
          caption: 'The description of the Pod, its processes and the folder /tmp are now safe outside of the cluster.',
        },
      },
      { id: 'verify', name: 'Verify', title: 'Count again', steps: finish, look: 'seven Pods and three files', picture: intruder('alone'), caption: 'The guests noticed nothing, and you still have everything you need to find out how they got in.', note: 'In a real case, now replace the image and every password that this Pod could read.' },
    ],
  },
  'm20-stateless': {
    icon: 'cut',
    summary: 'Capstone: bring a web app back using only the evidence.',
    intro: 'Users cannot reach the web app. Its Deployment says everything is fine. Find the break and restore the original path.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create the outage', steps: setup, look: 'pod/m20-client condition met',
        picture: servicePath('m20-web', false, 'Request fails'), caption: 'Two Pods are ready, and still no request gets through.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Find the break', steps: diagnose(), look: 'HTTP_FAILED',
        picture: servicePath('m20-web', false, 'HTTP_FAILED', 'service', 'broken-selector'), caption: 'Compare the labels on the Pods with what the Service is looking for.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'service/m20-web patched',
        picture: servicePath('m20-web', false, 'Request fails', undefined, 'broken-selector'), caption: 'The Deployment is healthy, so leave it alone. What needs to change?',
        answer: {
          hint: 'Try it yourself first. One field on one object is wrong.',
          picture: servicePath('m20-web', true, 'Ready to try again', 'service'), caption: 'The Service now selects the Pods that were there all along.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check from the same client', steps: finish, look: 'HTTP_OK',
        picture: servicePath('m20-web', true, 'HTTP_OK', 'client'), caption: 'The same client reaches the same name, and now it works.',
      },
    ],
  },
  'm20-stateful': {
    icon: 'disk',
    summary: 'Capstone: bring back a deleted file and prove that it survives.',
    intro: 'A file has been deleted from a volume. Restore it from a backup, then prove that it is still there after the Pod is replaced.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Lose the file on purpose', steps: setup, look: 'checkpoint=backup captured_bytes=19',
        picture: files('orders.csv deleted', 'failed'), caption: 'The script writes a file, saves a backup, and deletes the original.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'What is left?', steps: diagnose(), look: 'An empty /data folder and a 19-byte backup',
        picture: files('Bound, but empty', 'warning'), caption: 'The claim is still bound. Healthy storage does not mean your data is there.',
      },
      {
        id: 'restore', name: 'Restore', title: 'Copy the file back', steps: solve(0), look: 'checkpoint=before-replacement exec_status=0 expected_bytes=19 actual_bytes=19',
        picture: files('Bound, but empty', 'warning'), caption: 'The backup is on your computer and the volume is mounted in a Pod. How would you get the file across?',
        answer: {
          hint: 'Try it yourself first. The Pod has tar, so kubectl cp works.',
          picture: files('orders.csv is back', 'ready', 'm20-data', true), caption: 'The script copies the file into the Pod and compares every byte with the backup.',
        },
      },
      {
        id: 'replace', name: 'Replace', title: 'Replace the Pod', steps: solve(1), look: 'pod/m20-data condition met',
        picture: files('orders.csv', 'active', 'New m20-data'), caption: 'A new Pod mounts the same claim.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Compare the file once more', steps: finish, look: 'checkpoint=after-replacement exec_status=0 expected_bytes=19 actual_bytes=19',
        picture: files('orders.csv matches', 'ready', 'New m20-data'), caption: 'The file matches the backup after the Pod was replaced. It is really in the volume.',
      },
    ],
  },
  'm20-platform': {
    icon: 'loop',
    summary: 'Capstone: separate who declares an app from what keeps it running.',
    intro: 'One writer declares the app and a controller keeps it running. Test both jobs, then delete the app and watch its parts go too.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Declare the app and run the controller', steps: setup, look: 'reconciled m20-platform replicas=1',
        picture: picture([
          terminal('gitops', 'kv-gitops', 'Declares the app', 'active'), object('webapp', 'WebApp', 'm20-platform'), component('reconciler', 'Reconciler', 'Builds the parts', 'active'),
          object('deployment', 'Deployment'), object('config', 'ConfigMap'),
        ], works('gitops', 'webapp', 'owns'), works('webapp', 'reconciler', 'is read by'), works('reconciler', 'deployment'), works('reconciler', 'config')),
        caption: 'kv-gitops decides what the app should be. The reconciler makes it so.',
      },
      {
        id: 'conflict', name: 'Conflict', title: 'Let someone else change it', steps: diagnose(), look: 'conflict',
        picture: picture([terminal('gitops', 'kv-gitops', 'Owns these fields'), terminal('human', 'kv-human', 'Tries to change them', 'warning'), object('webapp', 'WebApp', 'Unchanged')], linked('gitops', 'webapp'), blocked('human', 'webapp')),
        caption: 'The second writer is refused, because those fields belong to kv-gitops.',
      },
      {
        id: 'repeat', name: 'Repeat', title: 'Run the controller again', steps: solve(0), look: 'reconciled m20-platform replicas=1, twice',
        picture: children('ready', 'Same object as before', 'm20-platform'), caption: 'Nothing has changed, so the Deployment stays the same object.',
      },
      {
        id: 'delete', name: 'Delete', title: 'Delete a part, then the whole app', steps: solve(1), look: 'webapp.labs.kv.example "m20-platform" deleted',
        picture: picture([
          terminal('you', 'kubectl delete', '', 'active'), object('webapp', 'WebApp', 'Deleted', 'failed'), object('deployment', 'Deployment', 'Owned by the WebApp', 'warning'), object('config', 'ConfigMap', 'Owned by the WebApp', 'warning'),
        ], works('you', 'webapp'), linked('webapp', 'deployment', 'owned'), linked('webapp', 'config', 'owned')),
        caption: 'The controller first repairs the missing ConfigMap. Then you delete the WebApp that owns both parts.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that everything went', steps: finish,
        note: 'If the parts have already gone, these commands can finish straight away.',
        picture: picture([component('collector', 'Garbage collector', 'Removes what lost its owner', 'active'), object('deployment', 'Deployment', 'Gone', 'failed'), object('config', 'ConfigMap', 'Gone', 'failed')], works('collector', 'deployment'), works('collector', 'config')),
        caption: 'Kubernetes removes objects whose owner has been deleted. You did not have to clean them up yourself.',
      },
    ],
  },
};
