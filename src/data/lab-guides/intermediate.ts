import {
  blocked, component, diagnose, explainAndFinish, finish, linked, object, picture, pod, service, setup, solve, storage, works,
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

export const intermediateGuides: LabGuides = {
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
