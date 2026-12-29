import {
  blocked, component, diagnose, explainAndFinish, finish, linked, machine, object, picture, pod, service, setup, solve, storage, terminal, works,
  type LabGuides,
} from './format';

type Focus = 'client' | 'service' | 'pods';
/** Shared by the labs where a Service has lost its Pods. */
export function servicePath(name: string, working: boolean, client: string, focus?: Focus, wrong = '') {
  // An empty label keeps the drawing from giving the answer away.
  const state = (part: Focus) => focus === part ? 'active' as const : 'idle' as const;
  const route = working ? works : blocked;
  return picture([
    pod('client', 'Client Pod', client, state('client')),
    service('service', `Service ${name}`, working || wrong ? `Looks for app=${working ? name : wrong}` : 'Port 80', working ? state('service') : wrong ? 'warning' : 'idle'),
    pod('web-1', 'web Pod', working || wrong ? `Ready, app=${name}` : 'Ready', state('pods')),
    pod('web-2', 'web Pod', working || wrong ? `Ready, app=${name}` : 'Ready', state('pods')),
  ], works('client', 'service', `http://${name}`), route('service', 'web-1'), route('service', 'web-2'));
}

const owners = [
  object('deployment', 'Deployment m02', 'Wants 2 Pods'),
  object('replicaset', 'ReplicaSet', 'Keeps 2 Pods running'),
];
const sharedFolder = (app: Parameters<typeof pod>[3], prepare: Parameters<typeof pod>[3]) => picture([
  component('prepare', 'prepare', 'Init container, runs first', prepare),
  storage('work', 'Shared folder', '/work/ready says prepared'),
  component('app', 'app', 'Reads /work/ready', app),
  component('companion', 'companion', 'Reads /work/ready', app),
], works('prepare', 'work', 'writes'), (app === 'active' ? works : linked)('work', 'app'), (app === 'active' ? works : linked)('work', 'companion'));

const configMap = (detail: string, state?: Parameters<typeof object>[3]) => object('config', 'ConfigMap m03', detail, state);

const backends = (one: 'ready' | 'unready') => picture([
  service('service', 'Service m05', 'Sends traffic to ready Pods'),
  pod('one', 'Pod one', one === 'ready' ? 'Ready' : 'Not ready, still running', one === 'ready' ? 'ready' : 'warning'),
  pod('two', 'Pod two', 'Ready', 'ready'),
], (one === 'ready' ? works : blocked)('service', 'one'), works('service', 'two'));

const placement = (focus?: 'pending' | 'both') => picture([
  pod('allowed', 'm07-allowed', 'No special request', focus === 'both' ? 'ready' : 'idle'),
  pod('pending', 'm07-pending', 'Needs a node labelled kv.example/absent', 'warning'),
  machine('nodes', 'Lab nodes', 'None has that label', focus === 'pending' ? 'active' : 'idle'),
], works('allowed', 'nodes', 'placed'), blocked('pending', 'nodes', 'no match'));

export const foundationGuides: LabGuides = {
  m23: {
    icon: 'pod',
    summary: 'Start here: put a web server on the cluster, delete a copy, and ask for more.',
    intro: 'This is your opening day. Ask for two copies of a web server, open the page, and then break something to see what happens.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Ask for two copies', steps: setup, look: 'deployment "m23" successfully rolled out',
        picture: picture([terminal('you', 'Your terminal'), object('deployment', 'Deployment m23', 'Wants 2 copies', 'active'), pod('one', 'Pod one', 'Ready', 'ready'), pod('two', 'Pod two', 'Ready', 'ready')],
          works('you', 'deployment', 'kubectl apply'), works('deployment', 'one'), works('deployment', 'two')),
        caption: 'The file resources.yaml is your standing order: always keep two copies.',
      },
      {
        id: 'list', name: 'List', title: 'Where do they run?', steps: diagnose(), look: 'Two Pods with READY 1/1',
        picture: picture([pod('one', 'Pod one', 'Ready', 'ready'), pod('two', 'Pod two', 'Ready', 'ready'), machine('nodes', 'Worker nodes', 'Chosen by Kubernetes', 'active')], works('one', 'nodes', 'runs on'), works('two', 'nodes', 'runs on')),
        caption: 'You said how many. Kubernetes decided where.',
      },
      {
        id: 'open', name: 'Open', title: 'Ask for the page', steps: solve(0), look: '<title>Welcome to nginx!</title>',
        picture: picture([terminal('wget', 'wget', 'Runs inside one Pod', 'active'), component('nginx', 'nginx', 'Answers on port 80', 'ready')], works('wget', 'nginx', '127.0.0.1:80')),
        caption: 'The page comes from a container on your practice cluster.',
      },
      {
        id: 'delete', name: 'Delete', title: 'Delete one copy', steps: solve(1), look: 'Two Pods again, one of them only seconds old',
        picture: picture([object('deployment', 'Deployment m23', 'Still wants 2 copies', 'active'), pod('one', 'Pod one', 'Deleted', 'failed'), pod('two', 'Pod two', 'Ready', 'ready'), pod('three', 'New Pod', 'New name', 'active')],
          linked('deployment', 'two'), works('deployment', 'three', 'one more')),
        caption: 'You did not start a new Pod. The standing order did.',
      },
      {
        id: 'scale', name: 'Scale', title: 'Ask for four', steps: solve(2), look: 'Four Pods with READY 1/1',
        picture: picture([object('deployment', 'Deployment m23', 'Wants 4 copies', 'active'), pod('two', 'Pod two', 'Ready', 'ready'), pod('three', 'Pod three', 'Ready', 'ready'), pod('four', 'Pod four', 'New', 'active'), pod('five', 'Pod five', 'New', 'active')],
          linked('deployment', 'two'), linked('deployment', 'three'), works('deployment', 'four'), works('deployment', 'five')),
        caption: 'You changed one number. Kubernetes did the rest.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'Welcome to nginx!',
        picture: picture([object('deployment', 'Deployment m23', '4 wanted, 4 ready', 'ready'), service('page', 'The page', 'Still opens')], works('deployment', 'page')),
        caption: 'Four wanted, four ready. You ran your first app on Kubernetes.',
      },
    ],
  },
  m01: {
    icon: 'pod',
    summary: 'Run a container on its own and one in a Pod, and see which answers a request.',
    intro: 'Run one container with Docker and another inside a Pod. Then find out which one answered a web request, and on what address.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Start a container and a Pod', steps: setup, look: 'process-complete',
        picture: picture([
          terminal('you', 'Your terminal'),
          component('process', 'BusyBox container', 'Prints its details, then exits'),
          pod('pod', 'Pod m01', 'nginx keeps running', 'active'),
        ], works('you', 'process', 'docker run'), works('you', 'pod', 'kubectl apply')),
        caption: 'Docker runs the first container directly. Kubernetes runs the second one inside a Pod.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Where did the Pod land?', steps: diagnose(), look: 'STATUS Running, with an IP and a NODE',
        picture: picture([pod('pod', 'Pod m01', 'Has its own IP address', 'active'), machine('node', 'Worker node', 'Runs the Pod')], works('pod', 'node', 'placed on')),
        caption: 'The Pod has its own IP address and a node to run on. The BusyBox container has already finished.',
      },
      {
        id: 'request', name: 'Request', title: 'Ask from inside the Pod', steps: solve(), look: '<title>Welcome to nginx!</title>',
        picture: picture([terminal('wget', 'wget', 'Runs inside Pod m01', 'active'), component('nginx', 'nginx', 'Listens on port 80')], works('wget', 'nginx', '127.0.0.1:80')),
        caption: 'Inside the Pod, 127.0.0.1 means the Pod itself. That is why nginx answers.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: 'Welcome to nginx!',
        picture: picture([pod('pod', 'Pod m01', 'Has an IP, serves port 80', 'ready')]),
        caption: 'The Pod has an address and serves the page. The two containers never shared either.',
      },
    ],
  },
  m02: {
    icon: 'gone',
    summary: 'Delete a Pod and watch Kubernetes make a new one in its place.',
    intro: 'A Deployment asks for two Pods. Delete one, and find out who notices and what comes back.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create the Deployment', steps: setup, look: 'deployment "m02" successfully rolled out',
        picture: picture([...owners, pod('one', 'Pod one', 'Ready', 'ready'), pod('two', 'Pod two', 'Ready', 'ready')],
          linked('deployment', 'replicaset', 'owns'), linked('replicaset', 'one'), linked('replicaset', 'two')),
        caption: 'You asked for two Pods, and two are ready.',
      },
      {
        id: 'owner', name: 'Owner', title: 'Who owns the Pods?', steps: diagnose(), look: 'ReplicaSet/m02-…',
        picture: picture([owners[0], { ...owners[1], state: 'active' }, pod('one', 'Pod one', 'Ready'), pod('two', 'Pod two', 'Ready')],
          works('deployment', 'replicaset', 'owns'), works('replicaset', 'one'), works('replicaset', 'two')),
        caption: 'The Deployment owns a ReplicaSet, and the ReplicaSet owns the Pods.',
      },
      {
        id: 'delete', name: 'Delete', title: 'Delete a Pod', steps: solve(), look: 'pod "m02-…" deleted',
        picture: picture([owners[0], { ...owners[1], state: 'active' }, pod('two', 'Pod two', 'Ready', 'ready'), pod('three', 'New Pod', 'New name and UID', 'active'), pod('one', 'Pod one', 'Deleted', 'failed')],
          linked('deployment', 'replicaset', 'owns'), linked('replicaset', 'two'), works('replicaset', 'three', 'creates')),
        caption: 'The ReplicaSet sees one Pod missing and creates another. It is a new Pod, not the old one restarted.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Count the Pods again', steps: finish, look: 'Two Pods, both READY 1/1',
        picture: picture([...owners, pod('two', 'Pod two', 'Ready', 'ready'), pod('three', 'New Pod', 'Ready', 'ready')],
          linked('deployment', 'replicaset', 'owns'), works('replicaset', 'two'), works('replicaset', 'three')),
        caption: 'Two are wanted and two are ready. The ReplicaSet has nothing left to do.',
      },
    ],
  },
  m03: {
    icon: 'file',
    summary: 'Change an object and see what stays the same and what moves on.',
    intro: 'Find a ConfigMap by its label, change it, and compare its identity and version before and after.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create the ConfigMap', steps: setup, look: 'configmap/m03 created',
        picture: picture([terminal('you', 'kubectl', 'Context kind-kv-lab'), configMap('message: hello', 'active')], works('you', 'config', 'apply')),
        caption: 'One small object in the kv-lab namespace. No Pods are needed.',
      },
      {
        id: 'find', name: 'Find', title: 'Find it by its label', steps: diagnose(), look: 'message: hello',
        picture: picture([terminal('you', 'kubectl', 'Selects lab=m03'), configMap('Label lab=m03', 'active')], works('you', 'config', 'label matches')),
        caption: 'The label finds the object. The context decides which cluster you are asking.',
      },
      {
        id: 'change', name: 'Change', title: 'Change it and compare', steps: solve(), look: 'configmap/m03 annotated',
        picture: picture([terminal('you', 'kubectl'), configMap('Same UID, new resourceVersion', 'active')], works('you', 'config', 'add annotation')),
        caption: 'The UID stays because it is still the same object. The resourceVersion changes because the object was updated.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check the result', steps: finish, quiet: true,
        picture: picture([configMap('message: hello, plus the new annotation', 'ready')]),
        caption: 'The original data is still there, and so is your annotation.',
      },
    ],
  },
  m04: {
    icon: 'disk',
    summary: 'Follow the order containers start in, and share a file between two of them.',
    intro: 'This Pod has three containers. One prepares a file and exits, then the other two start and read it.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create the Pod', steps: setup, look: 'pod/m04 condition met',
        picture: sharedFolder('idle', 'active'),
        caption: 'All of this is inside Pod m04. The init container runs first and writes a file.',
      },
      {
        id: 'order', name: 'Order', title: 'Read what each container did', steps: diagnose(), look: 'Completed',
        picture: sharedFolder('idle', 'ready'),
        caption: 'The init container finished before the app started, so the file was already there.',
      },
      {
        id: 'share', name: 'Share', title: 'Read the same file twice', steps: solve(), look: 'prepared, once from each container',
        picture: sharedFolder('active', 'ready'),
        caption: 'Both containers mount the same emptyDir volume, so they read the same file.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check the result', steps: finish, quiet: true,
        picture: sharedFolder('ready', 'ready'),
        caption: 'The volume belongs to the Pod, not to any one container.',
      },
    ],
  },
  m05: {
    icon: 'cut',
    summary: 'Take a Pod out of service without restarting it, then undo a release.',
    intro: 'Make one Pod fail its readiness check and see what stops: its traffic, or its container? Then roll out a change and undo it.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create the Deployment and Service', steps: setup, look: 'deployment "m05" successfully rolled out',
        picture: backends('ready'), caption: 'Both Pods pass their readiness check, so the Service can use both.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'See what the Service knows', steps: diagnose(), look: 'ready: true, twice',
        picture: backends('ready'), caption: 'The EndpointSlice lists each Pod address and whether it is ready.',
      },
      {
        id: 'readiness', name: 'Readiness', title: 'Make one Pod not ready', steps: solve(0), look: 'ready: false',
        picture: backends('unready'),
        caption: 'The Service stops choosing that Pod, but its container keeps running and is not restarted. The last commands make it ready again.',
      },
      {
        id: 'undo', name: 'Undo', title: 'Roll out a change, then undo it', steps: solve(1), look: 'deployment.apps/m05 rolled back',
        picture: picture([
          object('deployment', 'Deployment m05', 'Template back to the original', 'active'),
          object('old', 'First ReplicaSet', 'Scales back up', 'active'),
          object('new', 'Second ReplicaSet', 'release: two, scales down'),
        ], works('deployment', 'old', 'undo'), linked('deployment', 'new')),
        caption: 'Changing the Pod template creates a second ReplicaSet. Undo goes back to the first template.',
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it settled', steps: finish, look: 'deployment "m05" successfully rolled out',
        picture: backends('ready'), caption: 'Two Pods are ready, and the release annotation is gone.',
      },
    ],
  },
  m06: {
    icon: 'cut',
    summary: 'The Pods are healthy but every request fails. Find out why.',
    intro: 'The web Pods are healthy and DNS works, but every request fails. Find out why, and fix it without touching the Pods.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Break it on purpose', steps: setup,
        look: 'Starting state verified: the selector matches no ready endpoints and new HTTP fails.',
        picture: servicePath('m06', false, 'Request fails'), caption: 'Everything is running, and still no request gets through.',
      },
      {
        id: 'pods', name: 'Pods', title: 'Check the Pods first', steps: diagnose(0), look: 'READY 1/1 and app=m06 on both Pods',
        picture: servicePath('m06', false, 'Request fails', 'pods'),
        caption: 'Both Pods are ready, and both are labelled app=m06. The Pods are not the problem.',
      },
      {
        id: 'service', name: 'Service', title: 'What is the Service looking for?', steps: diagnose(1), look: '{"app":"no-match"}',
        picture: servicePath('m06', false, 'Request fails', 'service', 'no-match'),
        caption: 'The Service wants app=no-match. No Pod has that label, so there is nowhere to send traffic.',
      },
      {
        id: 'request', name: 'Request', title: 'Send a request', steps: diagnose(2), look: 'HTTP_FAILED',
        picture: servicePath('m06', false, 'HTTP_FAILED', 'client', 'no-match'),
        caption: 'DNS finds the Service. The request gets that far and stops.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(0), look: 'service/m06 patched',
        picture: servicePath('m06', false, 'Request fails', undefined, 'no-match'),
        caption: 'The Service wants app=no-match. The Pods say app=m06. What would you change?',
        answer: {
          hint: 'Try it yourself first. Compare what the Service is looking for with the label on the Pods.',
          picture: servicePath('m06', true, 'Ready to try again', 'service'),
          caption: 'The selector now matches the label, so the Service has its two Pods back.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: finish, look: '<title>Welcome to nginx!</title>',
        note: 'The change can take a moment to reach every node, so the script waits for it.',
        picture: servicePath('m06', true, 'Page loads', 'client'),
        caption: 'The page loads again. The Pods never changed. Only the Service did.',
      },
    ],
  },
  m07: {
    icon: 'node',
    summary: 'One Pod runs and one waits forever. Read why.',
    intro: 'Two Pods are created together. One runs, and the other stays Pending. Read the evidence and explain the difference.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Create both Pods', steps: setup, look: 'Burstable',
        picture: placement(), caption: 'One Pod is running. The other has nowhere to go.',
      },
      {
        id: 'inspect', name: 'Inspect', title: 'Why is it Pending?', steps: diagnose(), look: 'PodScheduled   False',
        picture: placement('pending'),
        caption: 'The Pod insists on a label that no node has. Its nodeSelector is a hard rule, so the scheduler rejects every node.',
      },
      {
        id: 'verify', name: 'Explain', title: 'What the evidence means', steps: explainAndFinish, look: 'pod/m07-allowed condition met',
        picture: placement('both'),
        caption: 'There is nothing to fix here. The scheduler did exactly what the Pod asked for.',
      },
    ],
  },
};
