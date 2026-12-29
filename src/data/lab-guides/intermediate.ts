import {
  blocked, component, diagnose, explainAndFinish, finish, linked, machine, object, picture, pod, service, setup, solve, storage, terminal, works,
  type LabGuides,
} from './format';
import { servicePath } from './foundations';

const policyPath = (allowed: boolean, client: string, reading = false) => picture([
  pod('client', 'm08-client', client, allowed ? 'ready' : 'idle'),
  allowed
    ? object('policy', 'Both policies', 'Nobody may connect, except this client', 'active')
    : object('policy', 'Policy m08-deny', 'Nobody may connect', reading ? 'active' : 'idle'),
  pod('web', 'web Pod', 'app=m08, healthy', allowed ? 'ready' : 'idle'),
], (allowed ? works : blocked)('client', 'web', 'HTTP'), linked('policy', 'web', 'applies to'));

const kept = (first: 'running' | 'gone', second = false, contents = 'Created for this claim') => picture([
  ...(second ? [pod('new', 'New Pod m09', 'Same name, new UID', 'ready')] : []),
  ...(first === 'running' ? [pod('old', 'Pod m09', 'Mounts /data', 'ready')] : []),
  object('claim', 'PVC m09', 'Bound', 'ready'),
  storage('volume', 'Volume', contents, 'active'),
  ...(first === 'gone' ? [pod('old', 'Old Pod m09', 'Deleted', 'failed')] : []),
], ...(first === 'running' ? [works('old', 'claim', 'uses')] : []), ...(second ? [works('new', 'claim', 'uses')] : []), works('claim', 'volume', 'bound to'));

const account = (reading = false) => picture([
  object('binding', 'RoleBinding', 'Joins the two', reading ? 'active' : 'idle'),
  object('account', 'ServiceAccount', 'm11-reader'),
  object('role', 'Role', 'May get, list and watch Pods', reading ? 'active' : 'idle'),
], works('binding', 'account', 'gives'), works('binding', 'role', 'the rights in'));

const crash = pod('crash', 'm12-crash', 'Missing config, keeps failing', 'failed');
const twoFaults = (working: boolean, client: string, focus?: 'service', wrong = 'wrong-label') => {
  const path = servicePath('m12', working, client, focus, wrong);
  return { ...path, nodes: [...path.nodes, crash] };
};

const autoscaler = (focus?: 'metrics') => picture([
  component('hpa', 'HPA m13', 'Wants 60% CPU', focus ? 'warning' : 'active'),
  service('metrics', 'Metrics API', 'Not installed', 'failed'),
  object('deployment', 'Deployment m13', '2 replicas, running', focus ? 'idle' : 'ready'),
], blocked('hpa', 'metrics', 'asks for CPU use'), linked('hpa', 'deployment', 'would scale'));

const release = (sign: 'blue' | 'green', both = false) => picture([
  terminal('visitor', 'Visitors'), service('service', 'Service m24', 'Looks for m24-' + sign, 'active'),
  pod('blue', 'Blue Pods', 'Menu 1', sign === 'blue' ? 'ready' : 'idle'),
  ...(both ? [pod('green', 'Green Pods', 'Menu 2', sign === 'green' ? 'ready' : 'idle')] : []),
], works('visitor', 'service'), works('service', sign));

const nameless = (dns: boolean, tried: boolean) => picture([
  pod('client', 'm25-client', dns ? 'Finds the name' : 'Cannot find the name', dns ? 'ready' : 'warning'),
  service('dns', 'DNS', 'Knows the name m25', dns ? 'ready' : 'idle'),
  service('web', 'Service m25', tried ? 'Answers' : undefined, tried ? 'ready' : 'idle'),
], (dns ? works : blocked)('client', 'dns', 'port 53'), ...(tried ? [works('client', 'web', dns ? 'by name' : 'by address')] : []));

const locker = (state: 'Released' | 'Available' | 'Bound', owner: 'gone' | 'none' | 'new') => picture([
  storage('volume', 'Volume', state + ', with order 1', state === 'Released' ? 'warning' : state === 'Bound' ? 'ready' : 'active'),
  ...(owner === 'gone' ? [object('claim', 'Old claim m26', 'Deleted', 'failed')] : []),
  ...(owner === 'new' ? [object('claim', 'New claim m26', 'Bound', 'ready'), pod('pod', 'Pod m26', 'Reads the order', 'ready')] : []),
], ...(owner === 'gone' ? [blocked('claim', 'volume', 'still named as owner')] : []), ...(owner === 'new' ? [works('pod', 'claim', 'uses'), works('claim', 'volume', 'owns')] : []));

const seats = (shop: boolean) => picture([
  machine('node', 'kv-lab-worker', shop ? 'The shop runs here' : 'Full', shop ? 'ready' : 'warning'),
  pod('report', 'Report', shop ? 'Has to wait' : 'Uses 70%', shop ? 'warning' : 'ready'),
  pod('shop', 'Shop', shop ? 'Priority 1000' : 'Needs 50%, waits', shop ? 'ready' : 'warning'),
], ...(shop ? [works('shop', 'node', 'runs on'), blocked('report', 'node', 'no room')] : [works('report', 'node', 'runs on'), blocked('shop', 'node', 'no room')]));

export const intermediateGuides: LabGuides = {
  m24: {
    icon: 'file',
    summary: 'Pack your own page into an image, run it, and switch to a new version.',
    intro: 'You will build two versions of a small web page. Then you turn the sign at the door, and every visitor sees the new one.',
    steps: [
      {
        id: 'start', name: 'Build', title: 'Build and start version 1.0', steps: setup, look: 'deployment "m24-blue" successfully rolled out',
        picture: picture([terminal('you', 'Your computer', 'docker build'), object('image', 'kv-m24:1.0', 'Your image', 'active'), machine('nodes', 'Nodes', 'Have the image'), pod('blue', 'Blue Pods', 'Menu 1', 'ready')],
          works('you', 'image'), works('image', 'nodes', 'kind load'), works('nodes', 'blue')),
        caption: 'The nodes do not see the images on your computer. You carry them over with kind load.',
      },
      {
        id: 'open', name: 'Open', title: 'Ask for the page', steps: diagnose(), look: 'Menu 1: lentil soup',
        picture: release('blue'), caption: 'The Service sends all visitors to the blue Pods.',
      },
      {
        id: 'green', name: 'Green', title: 'Build version 2.0 next to it', steps: solve(0), look: 'Menu 1: lentil soup',
        picture: release('blue', true), caption: 'The green Pods are ready, but no visitor sees them yet.',
      },
      {
        id: 'switch', name: 'Switch', title: 'Turn the sign', steps: solve(1), look: 'service/m24 patched',
        picture: release('green', true), caption: 'You changed one word in the Service. The way back is just as short.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'Menu 2: mango curry',
        picture: release('green', true), caption: 'Every new visitor sees menu 2, and no Pod had to stop for that.',
      },
    ],
  },
  m25: {
    icon: 'cut',
    summary: 'The app answers, but nobody can find its name. Repair it.',
    intro: 'Somebody made the cluster safer with a new policy. Since then, the client says that the web app is gone. Is it?',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Break it on purpose', steps: setup, look: 'HTTP_OK first, then HTTP_FAILED',
        picture: nameless(false, false), caption: 'The page opened until the policy arrived.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Try the name, then the address', steps: diagnose(), look: 'No answer for the name, but the page from the address',
        picture: nameless(false, true), caption: 'With the address, the page opens. So the app and the Service work. Only the name gets no answer.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'networkpolicy.networking.k8s.io/m25-allow-dns created',
        picture: nameless(false, true), caption: 'The client may only call the web app. Whom does it have to ask before that?',
        answer: {
          hint: 'Try it yourself first. The DNS Pods run in the namespace kube-system and listen on port 53.',
          picture: nameless(true, true), caption: 'A second policy opens the way to directory assistance, and to nothing else.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'HTTP_OK',
        picture: nameless(true, true), caption: 'The name works again, and the first policy is still there.',
      },
    ],
  },
  m26: {
    icon: 'disk',
    summary: 'Somebody deleted the claim. Bring the data back.',
    intro: 'An order is on a disk, but the claim for this disk is gone. The disk was set to Retain, so nothing is lost yet.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Make the accident happen', steps: setup, look: 'The volume is Released',
        picture: locker('Released', 'gone'), caption: 'The claim is gone. The volume still has the order.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Whose volume is it?', steps: diagnose(), look: 'Released, and the old owner in claimRef',
        picture: locker('Released', 'gone'), caption: 'There is still a note on the door with the name and the UID of the old claim.',
      },
      {
        id: 'free', name: 'Free', title: 'Free the volume', steps: solve(0), look: 'condition met',
        picture: locker('Released', 'gone'), caption: 'How can the volume get a new owner?',
        answer: {
          hint: 'Try it yourself first. One field of the volume remembers the old owner.',
          picture: locker('Available', 'none'), caption: 'Without claimRef, the volume is Available. The order is still on it.',
        },
      },
      {
        id: 'claim', name: 'Claim', title: 'Give it to a new claim', steps: solve(1), look: 'pod/m26 condition met',
        picture: locker('Available', 'none'), caption: 'A new claim could also get a new, empty disk. How do you ask for this one?',
        answer: {
          hint: 'Try it yourself first. A claim can name the volume it wants.',
          picture: locker('Bound', 'new'), caption: 'volumeName makes sure that the claim gets exactly this volume.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Is the order back?', steps: finish, look: 'order 1: mango curry',
        picture: locker('Bound', 'new'), caption: 'The order is back. You did this once in peace, so you can do it again in an emergency.',
      },
    ],
  },
  m27: {
    icon: 'node',
    summary: 'The node is full, and the shop has to wait. Let it in first.',
    intro: 'A report that could run tonight takes the place of the shop. Tell Kubernetes what is more important.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Fill the node', steps: setup, look: 'The report runs. The shop is Pending',
        picture: seats(false), caption: 'First come, first served. The report was first.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Why does the shop wait?', steps: diagnose(), look: 'Insufficient cpu',
        picture: seats(false), caption: 'Both Pods have priority 0. So Kubernetes does not know who matters more.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Let the shop in', steps: solve(), look: 'deployment.apps/m27-shop patched',
        picture: seats(false), caption: 'You may not touch the report. How do you tell Kubernetes that the shop is an ambulance?',
        answer: {
          hint: 'Try it yourself first. You need a PriorityClass, and the shop has to name it.',
          picture: seats(true), caption: 'The shop now has priority 1000. The scheduler asks the report to leave.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check who runs', steps: finish, look: 'deployment "m27-shop" successfully rolled out',
        picture: seats(true), caption: 'The shop runs. The report waits until there is room again.',
      },
    ],
  },
  m31: {
    icon: 'loop',
    summary: 'Five short tasks, one timer. Practise for the exam.',
    intro: 'This lab is different. You get five tasks and 15 minutes, and you should try them all before you look at an answer. The tasks are listed below under "Before you start".',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Start the timer', steps: setup, look: '15 minutes for five tasks',
        picture: picture([terminal('you', 'You', '15 minutes'), object('tasks', 'Five tasks', 'Read them all first', 'active'), pod('pods', 'Three Pods', 'For task 5', 'ready')], works('you', 'tasks')),
        caption: 'Read all five tasks first. Then begin with the easiest one.',
      },
      {
        id: 'look', name: 'Look', title: 'Look around', steps: diagnose(), look: 'kind: Deployment',
        picture: picture([terminal('kubectl', 'kubectl', '--dry-run=client -o yaml', 'active'), object('file', 'YAML', 'Written for you', 'ready')], works('kubectl', 'file', 'prints')),
        caption: 'Do not type YAML from an empty page. kubectl can print it.',
      },
      {
        id: 'app', name: 'Tasks 1-3', title: 'App, Service and ConfigMap', steps: solve(0), look: 'Three lines that end with "created" or "exposed"',
        picture: picture([object('one', 'Deployment', 'Task 1'), service('two', 'Service', 'Task 2'), object('three', 'ConfigMap', 'Task 3')]),
        caption: 'Each of these tasks is one command.',
        answer: {
          hint: 'Try it yourself first. The three commands begin with create, expose and create.',
          picture: picture([object('one', 'Deployment', '3 copies', 'ready'), service('two', 'Service', 'Port 80', 'ready'), object('three', 'ConfigMap', 'soup: lentil', 'ready')], works('two', 'one')),
          caption: 'kubectl expose copies the labels of the Deployment, so the selector fits.',
        },
      },
      {
        id: 'rights', name: 'Task 4', title: 'An account with few rights', steps: solve(1), look: 'rolebinding.rbac.authorization.k8s.io/m31-reader created',
        picture: picture([object('bot', 'ServiceAccount', 'm31-bot'), object('binding', 'RoleBinding', 'm31-reader'), object('role', 'Role', 'm31-reader')]),
        caption: 'Who, what, and the link between the two.',
        answer: {
          hint: 'Try it yourself first. You need three objects, and kubectl can create all of them.',
          picture: picture([object('bot', 'ServiceAccount', 'm31-bot', 'ready'), object('binding', 'RoleBinding', 'm31-reader', 'ready'), object('role', 'Role', 'get and list Pods', 'ready')], works('binding', 'bot', 'for'), works('binding', 'role', 'gives')),
          caption: 'In --serviceaccount, the namespace comes first: kv-lab:m31-bot.',
        },
      },
      {
        id: 'names', name: 'Task 5', title: 'Only the names', steps: solve(2), look: 'm31-asha and m31-chitra',
        picture: picture([pod('asha', 'm31-asha', 'shift=early', 'ready'), pod('ben', 'm31-ben', 'shift=late'), pod('chitra', 'm31-chitra', 'shift=early', 'ready'), object('file', 'early.txt', 'Two names')]),
        caption: 'Do not copy the names by hand.',
        answer: {
          hint: 'Try it yourself first. Use -l for the label and -o jsonpath or custom-columns for the names.',
          picture: picture([pod('asha', 'm31-asha', 'shift=early', 'ready'), pod('ben', 'm31-ben', 'shift=late'), pod('chitra', 'm31-chitra', 'shift=early', 'ready'), object('file', 'early.txt', 'Two names', 'ready')], works('asha', 'file'), works('chitra', 'file')),
          caption: 'The label picks the Pods, and JSONPath picks the names.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check your work', steps: finish, look: 'yes',
        picture: picture([terminal('you', 'You'), object('tasks', 'Five tasks', 'Done and checked', 'ready')], works('you', 'tasks')),
        caption: 'How long did you need? Clean up and try again tomorrow. It gets faster every time.',
      },
    ],
  },
  m08: {
    icon: 'lock',
    summary: 'A NetworkPolicy blocks everyone. Let one client back in.',
    intro: 'A policy now blocks all traffic to the web Pods. Let the one client that should have access back in, without removing the policy.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Break it on purpose', steps: setup, look: 'HTTP_OK first, then HTTP_FAILED',
        picture: policyPath(false, 'Request fails'), caption: 'Requests worked until the deny policy arrived.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'What is in the way?', steps: diagnose(), look: 'HTTP_FAILED',
        picture: policyPath(false, 'HTTP_FAILED', true),
        caption: 'The web Pods are ready, and the Service still lists them. The policy selects those Pods and allows no one in.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'networkpolicy.networking.k8s.io/m08-allow created',
        picture: policyPath(false, 'Request fails', true),
        caption: 'You need to let one client in and keep everyone else out. Which label would you use?',
        answer: {
          hint: 'Try it yourself first. Policies add up, so you can allow one client without deleting the deny policy.',
          picture: policyPath(true, 'Ready to try again'),
          caption: 'Both policies apply together. Anything that one of them allows gets through.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'HTTP_OK',
        picture: policyPath(true, 'HTTP_OK'), caption: 'The chosen client gets in. Everyone else is still blocked.',
      },
    ],
  },
  m09: {
    icon: 'disk',
    summary: 'Write a file, delete the Pod, and find the file still there.',
    intro: 'Store a file on a persistent volume, replace the Pod that wrote it, and check whether the file is still there.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create the claim and a Pod', steps: setup, look: 'pod/m09 condition met',
        picture: kept('running'), caption: 'The Pod asks for storage through a claim. The volume is created once the Pod has a node.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Follow the claim to its volume', steps: diagnose(), look: 'STATUS Bound',
        picture: kept('running'), caption: 'The Pod knows only the claim. The claim is bound to one volume.',
      },
      {
        id: 'replace', name: 'Replace', title: 'Write a file, then replace the Pod', steps: solve(), look: 'pod/m09 condition met',
        picture: kept('gone', true, 'proof.txt is still here'), caption: 'The old Pod is gone. The new one uses the same claim, so it gets the same volume.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Is the file still there?', steps: finish, quiet: true,
        picture: kept('running', false, 'proof.txt is still here'), caption: 'The new Pod reads the file that the old Pod wrote. The data lives in the volume, not in the Pod.',
      },
    ],
  },
  m10: {
    icon: 'pod',
    summary: 'Compare four ways to run Pods: by name, by node, once, and on a schedule.',
    intro: 'Kubernetes has a controller for each kind of work. Start four of them and compare what each one promises.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create the four workloads', steps: setup, look: 'completed-once',
        picture: picture([
          object('stateful', 'StatefulSet', 'Keeps a fixed name'), object('daemon', 'DaemonSet', 'One Pod on each eligible node'),
          object('job', 'Job', 'Runs until it finishes'), object('cron', 'CronJob', 'Starts Jobs on a schedule'),
        ]),
        caption: 'Four controllers, each with a different idea of what "done" means.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Look at what each one made', steps: diagnose(), look: 'm10-0, one agent for each eligible node, and completed-once',
        picture: picture([
          object('stateful', 'StatefulSet'), object('job', 'Job'),
          pod('zero', 'm10-0', 'Always this name', 'ready'), pod('task', 'm10-job Pod', 'Finished', 'ready'),
        ], works('stateful', 'zero'), works('job', 'task')),
        caption: 'A StatefulSet Pod keeps its name when it is replaced. A Job Pod runs once and stops.',
      },
      {
        id: 'verify', name: 'Explain', title: 'What each one promises', steps: explainAndFinish, look: 'job.batch/m10-job condition met',
        picture: picture([
          object('daemon', 'DaemonSet'), object('cron', 'CronJob', 'Suspended', 'warning'),
          pod('agent', 'm10-agent Pods', 'One on each eligible node', 'ready'), object('later', 'Future Jobs', 'None while suspended'),
        ], works('daemon', 'agent'), blocked('cron', 'later')),
        caption: 'The DaemonSet covers every eligible node. The CronJob is suspended, so it starts nothing.',
      },
    ],
  },
  m11: {
    icon: 'lock',
    summary: 'Give an account the right to read Pods, and nothing more.',
    intro: 'A ServiceAccount may list Pods but not read Secrets. Find the rule that says so, then prove it.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create the account and its rights', steps: setup, look: 'pod/m11 condition met',
        picture: account(), caption: 'The Role lists what is allowed. The RoleBinding says who gets it.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Read the rule', steps: diagnose(), look: 'verbs: get, list, watch on pods',
        picture: account(true), caption: 'Secrets are not in the Role. Kubernetes denies anything that no rule allows.',
      },
      {
        id: 'verify', name: 'Prove', title: 'Test both answers', steps: explainAndFinish, quiet: true,
        picture: picture([
          object('account', 'ServiceAccount', 'm11-reader', 'active'),
          object('pods', 'List Pods', 'Yes', 'ready'), object('secrets', 'Read Secrets', 'No', 'failed'),
        ], works('account', 'pods'), blocked('account', 'secrets')),
        caption: 'Rights in the API are separate from limits inside the container. This one also runs as user 1000, without a token.',
      },
    ],
  },
  m12: {
    icon: 'cut',
    summary: 'Two things are broken at once. Work out which one stops the requests.',
    intro: 'One Pod keeps crashing, and requests to the web app fail. It is tempting to blame the crash. Check before you do.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create both problems', steps: setup, look: 'pod/m12-client condition met',
        picture: twoFaults(false, 'Request fails', undefined, ''), caption: 'A crashing Pod and a failing request. Are they connected?',
      },
      {
        id: 'crash', name: 'Crash', title: 'Read the crash', steps: diagnose(0), look: 'fatal: missing required config',
        picture: picture([{ ...crash, state: 'failed' }, object('config', 'Required config', 'Was never provided', 'warning')], blocked('crash', 'config', 'needs')),
        caption: 'The process stops because its configuration is missing. It has nothing to do with the web app.',
      },
      {
        id: 'service', name: 'Service', title: 'Check the request path', steps: diagnose(1), look: 'HTTP_FAILED',
        picture: twoFaults(false, 'HTTP_FAILED', 'service'),
        caption: 'The web Pods are healthy, but the Service selects none of them. That is what stops the requests.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix the requests', steps: solve(), look: 'service/m12 patched',
        picture: twoFaults(false, 'Request fails'), caption: 'Which of the two problems would you fix to bring the web app back?',
        answer: {
          hint: 'Try it yourself first. Leave the crashing Pod alone and compare the Service selector with the web Pods.',
          picture: twoFaults(true, 'Ready to try again', 'service'), caption: 'The Service finds its Pods. The crashing Pod is still crashing, and it never mattered here.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'HTTP_OK',
        picture: twoFaults(true, 'HTTP_OK'), caption: 'Requests work while the other Pod still fails. They were two separate problems.',
      },
    ],
  },
  m13: {
    icon: 'loop',
    summary: 'An autoscaler is set up but cannot scale. Find what it is missing.',
    intro: 'Render a Kustomize folder, apply it, and find out why its autoscaler cannot make a decision.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Render and apply the folder', steps: setup, look: 'deployment "m13" successfully rolled out',
        picture: picture([
          object('folder', 'Kustomize folder', 'Two files', 'active'),
          object('config', 'ConfigMap', 'Generated for you'), object('deployment', 'Deployment m13', '2 replicas'),
          component('hpa', 'HPA m13', 'Scales on CPU'),
        ], works('folder', 'config'), works('folder', 'deployment'), works('folder', 'hpa')),
        caption: 'Kustomize turns a small folder into the full set of objects.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Ask the autoscaler what is wrong', steps: diagnose(), look: 'FailedGetResourceMetric',
        picture: autoscaler('metrics'), caption: 'The autoscaler asks how busy the Pods are, and nothing answers. The cluster has no metrics server.',
      },
      {
        id: 'verify', name: 'Explain', title: 'What the evidence means', steps: explainAndFinish, look: 'horizontalpodautoscaler.autoscaling/m13 condition met',
        picture: autoscaler(), caption: 'The Deployment keeps running with 2 replicas. Without numbers, the autoscaler makes no CPU decision.',
      },
    ],
  },
};
