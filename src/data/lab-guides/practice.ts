import {
  blocked, component, diagnose, finish, linked, machine, object, picture, pod, service, setup, solve, terminal, works,
  type LabGuides,
} from './format';

const crashing = (state: 'crash' | 'config' | 'up') => picture([
  object('config', 'ConfigMap p05-settings', state === 'crash' ? 'Settings for the app' : state === 'config' ? 'Says DATABSE_URL' : 'Says DATABASE_URL', state === 'config' ? 'warning' : state === 'up' ? 'ready' : 'idle'),
  pod('one', 'orders Pod', state === 'up' ? 'Ready' : 'CrashLoopBackOff', state === 'up' ? 'ready' : 'failed'),
  pod('two', 'orders Pod', state === 'up' ? 'Ready' : 'CrashLoopBackOff', state === 'up' ? 'ready' : 'failed'),
], (state === 'up' ? works : linked)('config', 'one'), (state === 'up' ? works : linked)('config', 'two'));

/** Which rule sends requests where. Both ways in are drawn while they run side by side. */
const wayIn = (way: 'ingress' | 'draft' | 'complete' | 'gateway') => picture([
  terminal('client', 'You', 'shop.example.test'),
  ...(way === 'gateway' ? [] : [object('ingress', 'Ingress p06', '/ and /api', way === 'ingress' ? 'active' : 'idle')]),
  ...(way === 'ingress' ? [] : [object('gateway', 'Gateway p06', way === 'draft' ? 'Route has only /' : 'Route has / and /api', way === 'draft' ? 'warning' : 'ready')]),
  pod('shop', 'shop Pod', 'Answers /', 'ready'),
  pod('api', 'api Pod', 'Answers /api', 'ready'),
], ...(way === 'gateway' ? [] : [(way === 'ingress' ? works : linked)('client', 'ingress'), (way === 'ingress' ? works : linked)('ingress', 'shop'), (way === 'ingress' ? works : linked)('ingress', 'api')]),
...(way === 'ingress' ? [] : [works('client', 'gateway'), works('gateway', 'shop'), (way === 'draft' ? blocked : works)('gateway', 'api')]));

const port = (target: 80 | 81 | undefined, client: string, focus = false) => picture([
  pod('client', 'p01-client', client, target === 80 ? 'ready' : 'idle'),
  service('service', 'Service p01', target ? `Port 80, sends to ${target}` : 'Port 80', target === 81 ? 'warning' : focus ? 'active' : 'idle'),
  pod('web', 'web Pod', target ? 'Listens on 80' : 'Ready', target === 80 ? 'ready' : 'idle'),
], works('client', 'service', 'http://p01'), (target === 80 ? works : blocked)('service', 'web', target && `port ${target}`));

const reserved = (tolerates: boolean, focus = false) => picture([
  pod('pod', 'Pod p02', tolerates ? 'Tolerates the taint' : 'Must run on kv-lab-worker', tolerates ? 'ready' : 'warning'),
  machine('node', 'kv-lab-worker', 'Taint: p02=reserved', focus ? 'active' : tolerates ? 'ready' : 'idle'),
], (tolerates ? works : blocked)('pod', 'node', tolerates ? 'placed' : 'taint not tolerated'));

const claim = (bound: boolean, focus = false, known = true) => picture([
  pod('pod', 'Pod p03', bound ? 'Running' : 'Pending', bound ? 'ready' : 'warning'),
  object('claim', 'PVC p03', bound ? 'Bound' : 'Pending', bound ? 'ready' : 'warning'),
  component('class', bound ? 'standard' : known ? 'p03-missing' : 'Storage', bound ? 'A StorageClass that exists' : known ? 'No such StorageClass' : 'Nothing arrives', bound ? 'ready' : 'failed'),
  ...(focus ? [component('real', 'standard', 'The class this cluster has', 'active' as const)] : []),
], linked('pod', 'claim', 'uses'), (bound ? works : blocked)('claim', 'class', 'asks for'));

const access = (granted: boolean, focus = false) => picture([
  object('account', 'p04-reader', 'Account in kv-lab', 'active'),
  object('home', 'ConfigMaps in kv-lab', 'Allowed', 'ready'),
  object('target', 'p04-status', 'In the second namespace', granted ? 'ready' : focus ? 'warning' : 'idle'),
], works('account', 'home', 'read'), (granted ? works : blocked)('account', 'target', 'read'));

export const practiceGuides: LabGuides = {
  p01: {
    icon: 'cut',
    summary: 'The labels match, and the requests still fail.',
    intro: 'The Pod is ready, the Service finds it, and requests still fail. Follow a request to the point where it stops.',
    steps: [
      { id: 'start', name: 'Start', title: 'Create the problem', steps: setup, look: 'pod/p01-client condition met', picture: port(undefined, 'Request fails'), caption: 'The Service has a ready Pod, and requests to it fail.' },
      {
        id: 'inspect', name: 'Inspect', title: 'Follow the request', steps: diagnose(), look: 'port: 81, a working page on port 80, and HTTP_FAILED',
        picture: port(81, 'HTTP_FAILED'), caption: 'nginx answers on port 80 inside the Pod. The Service sends traffic to port 81, where nothing listens.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'service/p01 patched',
        picture: port(81, 'Request fails'), caption: 'Clients should keep using port 80. Which number would you change?',
        answer: { hint: 'Try it yourself first. A Service has two ports: the one clients use, and the one it sends traffic to.', picture: port(80, 'Ready to try again', true), caption: 'The Service now sends traffic to the port nginx listens on.' },
      },
      { id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'HTTP_OK', picture: port(80, 'HTTP_OK'), caption: 'The same address works. The Pod and the selector never changed.' },
    ],
  },
  p02: {
    icon: 'node',
    summary: 'A worker is reserved. Get one Pod onto it, and only that one.',
    intro: 'One worker is reserved with a taint, and Pod p02 has to run there. Give the Pod permission without opening the worker to everyone.',
    steps: [
      { id: 'start', name: 'Start', title: 'Reserve the worker', steps: setup, look: 'node/kv-lab-worker tainted', picture: reserved(false), caption: 'The Pod asks for one worker, and that worker turns it away.' },
      {
        id: 'inspect', name: 'Inspect', title: 'Read both sides', steps: diagnose(), look: 'labs.kv.example/p02=reserved:NoSchedule',
        picture: reserved(false, true), caption: 'The node has a taint, and the Pod has nothing that tolerates it.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'pod/p02 patched',
        picture: reserved(false), caption: 'You could remove the taint, but then any Pod could use this worker. What else could you change?',
        answer: { hint: 'Try it yourself first. Add a toleration to the Pod that matches this one taint.', picture: reserved(true), caption: 'The toleration gives permission, and the nodeSelector still picks the worker. The Pod needs both.' },
      },
      { id: 'verify', name: 'Verify', title: 'Check where it landed', steps: finish, look: 'pod/p02 condition met', picture: reserved(true), caption: 'The Pod runs on the reserved worker. Pods without the toleration still cannot be scheduled there.' },
    ],
  },
  p03: {
    icon: 'disk',
    summary: 'A claim waits for storage that nobody can provide.',
    intro: 'A Pod is stuck waiting for its storage. Find out what the claim is asking for, and why nothing answers.',
    steps: [
      { id: 'start', name: 'Start', title: 'Create the claim and its Pod', steps: setup, look: 'persistentvolumeclaim/p03 created', picture: claim(false, false, false), caption: 'The Pod waits for the claim, and the claim waits for a volume.' },
      {
        id: 'inspect', name: 'Inspect', title: 'What is the claim asking for?', steps: diagnose(), look: 'p03-missing in the claim, and standard in the list of classes',
        picture: claim(false, true), caption: 'The claim names a StorageClass that this cluster does not have.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'persistentvolumeclaim/p03 created',
        picture: claim(false, true), caption: 'The class on an existing claim cannot simply be swapped. What would you do with an empty, unbound claim?',
        answer: { hint: 'Try it yourself first. The claim holds no data yet, so it is safe to replace. The commands check that before they delete anything.', picture: claim(true), caption: 'The new claim asks for a class that exists, so a volume is created and bound.' },
      },
      { id: 'verify', name: 'Verify', title: 'Check the claim and the file', steps: finish, look: 'pod/p03 condition met', picture: claim(true), caption: 'The claim is bound, and the Pod can read back the file it wrote.' },
    ],
  },
  p04: {
    icon: 'lock',
    summary: 'Let an account read one object in another namespace, and nothing else.',
    intro: 'An account needs to read one ConfigMap in another namespace. Give it exactly that, and check that everything else is still refused.',
    steps: [
      { id: 'start', name: 'Start', title: 'Create the account and both namespaces', steps: setup, look: 'configmap/p04-status created', picture: access(false), caption: 'The account can read ConfigMaps at home, but not next door.' },
      {
        id: 'inspect', name: 'Inspect', title: 'Ask the same question twice', steps: diagnose(), look: 'kind: RoleBinding',
        picture: access(false, true), caption: 'A RoleBinding works only in its own namespace, and the second namespace has none for this account.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'rolebinding.rbac.authorization.k8s.io/p04-status-reader created',
        picture: access(false, true), caption: 'Where do the Role and the RoleBinding need to go?',
        answer: { hint: 'Try it yourself first. Put the Role next to the object, name that one object, and allow only get.', picture: access(true), caption: 'The new Role and RoleBinding live beside the object. They name an account from the other namespace.' },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check what it can and cannot do', steps: finish, quiet: true,
        picture: picture([
          object('account', 'p04-reader', '', 'active'), object('read', 'Read p04-status', 'Yes', 'ready'), object('other', 'Everything else tested', 'No', 'failed'),
        ], works('account', 'read'), blocked('account', 'other')),
        caption: 'It can read that one ConfigMap. Changing it, reading others and reading Secrets are all refused.',
      },
    ],
  },
  p05: {
    icon: 'loop',
    summary: 'An app starts, stops and starts again. Find out what it is missing.',
    intro: 'The orders app will not stay up. Nothing is wrong with its image. Let the app tell you what it needs, then find where that should come from.',
    steps: [
      { id: 'start', name: 'Start', title: 'Create the crashing app', steps: setup, look: 'CrashLoopBackOff in both rows', picture: crashing('crash'), caption: 'Both Pods crash, and Kubernetes waits longer before every new try.' },
      { id: 'logs', name: 'Logs', title: 'Ask the app what happened', steps: diagnose(0), look: 'fatal: DATABASE_URL is not set', picture: crashing('crash'), caption: 'The app stops itself, because one setting is missing.' },
      { id: 'settings', name: 'Settings', title: 'Look at its settings', steps: diagnose(1), look: '"DATABSE_URL" in the data', picture: crashing('config'), caption: 'The ConfigMap has the value under a misspelled name, so the app never finds it.' },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'deployment.apps/p05 restarted',
        picture: crashing('config'), caption: 'You could set the variable in the Deployment. Where does this app expect its settings to live?',
        answer: { hint: 'Try it yourself first. Correct the name at its source, so that every new Pod gets it.', picture: crashing('up'), caption: 'The name is right now, and the restart gives every Pod the new settings at once.' },
      },
      { id: 'verify', name: 'Verify', title: 'Check that it stays up', steps: finish, look: 'Hello from p05', picture: crashing('up'), caption: 'Both Pods run, and a new one would start with the same settings.' },
    ],
  },
  p06: {
    icon: 'cut',
    summary: 'Run both side by side, find the rule that got lost, then switch over.',
    intro: 'An app still uses Ingress. Put a Gateway next to it, send the same requests to both, and only then take the Ingress away.',
    steps: [
      { id: 'start', name: 'Start', title: 'Create the apps and their Ingress', steps: setup, look: 'ingress.networking.k8s.io/p06 condition met', picture: wayIn('ingress'), caption: 'One Ingress in front of two apps.' },
      { id: 'ingress', name: 'Ingress', title: 'See what works today', steps: diagnose(0), look: '/api  answered by api', picture: wayIn('ingress'), caption: 'The Ingress has two rules: /api goes to one app, everything else to the other.' },
      {
        id: 'gateway', name: 'Gateway', title: 'Put a Gateway next to it', steps: diagnose(1), look: '/api  answered by shop', picture: wayIn('draft'), caption: 'The Gateway works, but the shop answers for /api. The route has no rule for it.',
        note: 'Nothing changes for your users yet. The Ingress and the Gateway have different addresses.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Add what is missing', steps: solve(0), look: '/api  answered by api',
        picture: wayIn('draft'), caption: 'What does the Ingress have that the route does not?',
        answer: { hint: 'Try it yourself first. Edit route.yaml until the Gateway gives the same answers as the Ingress.', picture: wayIn('complete'), caption: 'Now both ways in give the same answers.' },
      },
      { id: 'switch', name: 'Switch', title: 'Take the Ingress away', steps: solve(1), look: 'ingress.networking.k8s.io "p06" deleted', picture: wayIn('gateway'), caption: 'In a real move you change DNS first, and wait until the old address gets no more requests.' },
      { id: 'verify', name: 'Verify', title: 'Check that the app still answers', steps: finish, look: 'Accepted=True, then the same two answers', picture: wayIn('gateway'), caption: 'Only the Gateway is left.' },
    ],
  },
};
