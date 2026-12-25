import { build, currentSet, newPod, removePods, settle, type Cluster, type Template } from '../lib/puzzles/cluster';
import { describeService, getDeployment, getImages, getPods, getReplicaSets, schedulingEvent } from '../lib/puzzles/kubectl';

export interface Evidence { label: string; command: string | ((cluster: Cluster) => string); show: (cluster: Cluster) => string }
export interface Move {
  id: string;
  label: string;
  command: string | ((cluster: Cluster) => string);
  /** What the player did, as the first line of the story. */
  did: string;
  /** Changes the cluster, or returns the reason the API server refuses. */
  apply: (cluster: Cluster) => string | void;
  /** What this move teaches, shown once everything has settled. */
  why: string;
}
export interface Puzzle {
  id: string;
  title: string;
  symptom: string;
  goal: string;
  start: () => Cluster;
  evidence: Evidence[];
  moves: Move[];
  /** Ready Pods the app needs at the end. */
  ready: number;
  /** Ready Pods it must never drop below while the player's change rolls out. */
  floor?: number;
  /** Anything else that has to be true. */
  also?: (cluster: Cluster) => boolean;
  lesson: string;
  lab?: string;
}

const pods: Evidence = { label: 'Pods', command: 'kubectl get pods -o wide', show: cluster => getPods(cluster) };
const labels: Evidence = { label: 'Pod labels', command: 'kubectl get pods --show-labels', show: cluster => getPods(cluster, true) };
const sets: Evidence = { label: 'ReplicaSets', command: 'kubectl get replicasets', show: getReplicaSets };
const deployment: Evidence = { label: 'Deployment', command: 'kubectl get deployment', show: getDeployment };
const service = (name: string): Evidence => ({ label: 'Service', command: `kubectl describe service ${name}`, show: describeService });
const events: Evidence = { label: 'Scheduling events', command: cluster => `kubectl describe pod ${(cluster.pods.find(pod => !pod.node) ?? cluster.pods[0]).name}`, show: schedulingEvent };

const image = 'nginx:1.28.0-alpine';
const change = (cluster: Cluster, template: Partial<Template>) => { cluster.deployment.template = { ...cluster.deployment.template, ...template }; };
const patch = (kind: string, name: string, path: string, value: string | number) => `kubectl patch ${kind} ${name} --type=json -p '[{"op":"replace","path":"${path}","value":${JSON.stringify(value)}}]'`;
const restart = (name: string, why: string): Move => ({
  id: 'restart', label: 'Restart the Deployment', command: `kubectl rollout restart deployment/${name}`, did: 'You restart the Deployment.',
  apply: cluster => change(cluster, { restarted: true }), why,
});
const deletePod = (pick: (cluster: Cluster) => string, label: string, why: string): Move => ({
  id: 'delete-pod', label, command: cluster => `kubectl delete pod ${pick(cluster)}`, did: 'You delete the Pod.',
  apply: cluster => removePods(cluster, [pick(cluster)]), why,
});
const first = (cluster: Cluster) => cluster.pods[0].name;

/** A cluster that was fine until its Deployment, Service or nodes changed. */
function broken(cluster: Cluster, damage: (cluster: Cluster) => void) {
  damage(cluster);
  return settle(cluster).at(-1)?.cluster ?? cluster;
}

export const puzzles: Puzzle[] = [
  {
    id: 'missing-pod', title: 'One Pod short',
    symptom: 'Someone deleted a Pod. The web app should have three and now has two.',
    goal: 'Get back to three Pods. At least two must keep serving the whole time.',
    ready: 3, floor: 2, lesson: 'm02-l02', lab: 'm02',
    start() { const cluster = build({ name: 'web', replicas: 3 }); removePods(cluster, [first(cluster)]); return cluster; },
    evidence: [pods, deployment],
    moves: [
      { id: 'run', label: 'Create a Pod by hand', command: `kubectl run web-extra --image=${image} --labels=app=web`, did: 'You create a Pod called web-extra.',
        apply: cluster => { newPod(cluster, cluster.deployment.template, 'web').name = 'web-extra'; },
        why: 'Your Pod works, but nothing owns it. The ReplicaSet made its own replacement anyway, and if web-extra dies, nothing will bring it back.' },
      { id: 'wait', label: 'Do nothing and watch', command: 'kubectl get pods --watch', did: 'You wait.', apply: () => {},
        why: 'The ReplicaSet wants three Pods and keeps counting. Whenever it finds fewer, it makes a new one. A missing Pod is its job, not yours.' },
      deletePod(first, 'Delete another Pod to shake things up', 'The ReplicaSet does bring everything back, but for a moment only one Pod was serving. Deleting Pods never makes the controller work faster. It only lowers capacity.'),
    ],
  },
  {
    id: 'five-pods', title: 'Room for a sale',
    symptom: 'A sale starts in ten minutes. The shop runs three Pods and needs five.',
    goal: 'Run five Pods, and keep it that way.',
    ready: 5, lesson: 'm05-l01',
    start: () => build({ name: 'shop', replicas: 3 }),
    evidence: [pods, deployment, sets],
    moves: [
      { id: 'scale-set', label: 'Scale the ReplicaSet to five', command: cluster => `kubectl scale replicaset/${cluster.replicaSets[0].name} --replicas=5`, did: 'You scale the ReplicaSet to five.',
        apply: cluster => { cluster.replicaSets[0].replicas = 5; },
        why: 'The Deployment owns the ReplicaSet, and the Deployment still says three. Its controller put the number back. Change the object at the top, not the one it manages.' },
      { id: 'run', label: 'Create two Pods by hand', command: `kubectl run shop-4 --image=${image} --labels=app=shop\nkubectl run shop-5 --image=${image} --labels=app=shop`, did: 'You create shop-4 and shop-5.',
        apply: cluster => { for (const name of ['shop-4', 'shop-5']) newPod(cluster, cluster.deployment.template, 'shop').name = name; },
        why: 'The Service sends them traffic, so it looks fine. But nothing owns these two. Lose one in the middle of the sale and it stays lost.' },
      { id: 'scale', label: 'Scale the Deployment to five', command: 'kubectl scale deployment/shop --replicas=5', did: 'You scale the Deployment to five.',
        apply: cluster => { cluster.deployment.replicas = 5; },
        why: 'You changed the number you want, and the controllers did the rest. When a Pod went away, they brought the count back to five.' },
    ],
  },
  {
    id: 'no-endpoints', title: 'Nobody home',
    symptom: 'Every request to the shop fails, yet all its Pods are running and ready.',
    goal: 'Get requests through to the shop.',
    ready: 3, lesson: 'm06-l01', lab: 'm06',
    start: () => build({ name: 'shop', replicas: 3, service: { selector: 'shop-web' } }),
    evidence: [pods, labels, service('shop')],
    moves: [
      { id: 'relabel', label: 'Give a Pod the label the Service wants', command: cluster => `kubectl label pod ${first(cluster)} app=shop-web --overwrite`, did: 'You change the label on one Pod to app=shop-web.',
        apply: cluster => { cluster.pods[0].app = 'shop-web'; },
        why: 'Requests worked for a moment, through one Pod. But its new label took it away from the ReplicaSet, so nothing replaced it when it was deleted.' },
      restart('shop', 'You got fresh Pods with the same label, app=shop. The Service still looks for app=shop-web, so it still finds nobody.'),
      { id: 'selector', label: "Correct the Service's selector", command: `kubectl patch service shop -p '{"spec":{"selector":{"app":"shop"}}}'`, did: 'You change the selector to app=shop.',
        apply: cluster => { cluster.service.selector = 'shop'; },
        why: 'A Service finds its Pods by label. Now it finds these three, and every Pod that replaces them, because the replacements carry the same label.' },
      { id: 'template-label', label: 'Change the label in the Deployment', command: `kubectl patch deployment shop -p '{"spec":{"template":{"metadata":{"labels":{"app":"shop-web"}}}}}'`, did: 'You change the label in the Pod template.',
        apply: () => 'The API server refuses: the Deployment looks for Pods labelled app=shop, so its own template must keep that label.',
        why: 'A Deployment and its template have to agree on their labels, and the selector cannot change after it is created. The Service is the object that has it wrong.' },
    ],
  },
  {
    id: 'wrong-port', title: 'The right door',
    symptom: 'The Service has found its Pods, but every connection is refused.',
    goal: 'Get requests through. Other apps already call this Service on port 80.',
    ready: 2, lesson: 'm06-l01', lab: 'p01',
    start: () => build({ name: 'api', replicas: 2, template: { containerPort: 80 }, service: { targetPort: 8080 } }),
    evidence: [pods, service('api'), { label: 'What the app listens on', command: cluster => `kubectl exec ${first(cluster)} -- netstat -tln`, show: () => 'Proto  Local Address  State\ntcp    0.0.0.0:80     LISTEN' }],
    moves: [
      { id: 'port', label: "Change the Service's port to 8080", command: patch('service', 'api', '/spec/ports/0/port', 8080), did: 'You change the Service port to 8080.',
        apply: cluster => { cluster.service.port = 8080; },
        why: 'Port is the number clients call, and they call 80. Now the Service does not answer them at all. The number to change is the one behind it.' },
      { id: 'target', label: 'Send traffic to port 80 on the Pods', command: patch('service', 'api', '/spec/ports/0/targetPort', 80), did: 'You change targetPort to 80.',
        apply: cluster => { cluster.service.targetPort = 80; },
        why: 'targetPort is the port on the Pod. It has to match what the app really listens on. Clients noticed nothing, because the port they call stayed the same.' },
      { id: 'container-port', label: 'Declare port 8080 on the container', command: patch('deployment', 'api', '/spec/template/spec/containers/0/ports/0/containerPort', 8080), did: 'You change containerPort to 8080.',
        apply: cluster => change(cluster, { containerPort: 8080 }),
        why: 'containerPort is only a note for people and tools. It replaced your Pods, but the app inside still listens on 80.' },
    ],
  },
  {
    id: 'never-ready', title: 'Running, not ready',
    symptom: 'Both Pods say Running. The Service sends them nothing.',
    goal: 'Get both Pods ready and receiving requests.',
    ready: 2, lesson: 'm05-l03', lab: 'm05',
    start: () => build({ name: 'docs', replicas: 2, template: { probe: '/healthz' } }),
    evidence: [pods, service('docs'), {
      label: 'Pod events', command: cluster => `kubectl describe pod ${first(cluster)}`,
      show: () => 'Readiness:  http-get http://:80/healthz\nEvents:\n  Warning  Unhealthy  Readiness probe failed:\n    HTTP probe failed with statuscode: 404',
    }, { label: 'Ask the app yourself', command: cluster => `kubectl exec ${first(cluster)} -- wget -S -qO /dev/null http://127.0.0.1/`, show: () => '  HTTP/1.1 200 OK' }],
    moves: [
      deletePod(first, 'Delete a Pod so it starts fresh', 'The replacement came from the same template, so it has the same wrong probe. A new Pod only helps when the fault is in the old one.'),
      { id: 'probe', label: 'Point the readiness probe at /', command: patch('deployment', 'docs', '/spec/template/spec/containers/0/readinessProbe/httpGet/path', '/'), did: 'You change the probe path to / in the Deployment.',
        apply: cluster => change(cluster, { probe: '/' }),
        why: 'The app was healthy all along. The probe asked for a page that does not exist. You fixed the template, so every Pod made from it gets the right question.' },
      { id: 'scale', label: 'Add two more Pods', command: 'kubectl scale deployment/docs --replicas=4', did: 'You scale the Deployment to four.',
        apply: cluster => { cluster.deployment.replicas = 4; },
        why: 'Now four Pods are running and none is ready. More copies of the same template fail the same way.' },
    ],
  },
  {
    id: 'stuck-rollout', title: 'Halfway through a release',
    symptom: 'A new release has been stuck for ten minutes. One Pod cannot start.',
    goal: 'Get back to a clean release. All three working Pods must keep serving.',
    ready: 3, floor: 3, also: cluster => cluster.pods.every(pod => pod.ready), lesson: 'm05-l02',
    start: () => broken(build({ name: 'web', replicas: 3 }), cluster => change(cluster, { image: 'nginx:1.28.0-alpin' })),
    evidence: [pods, { label: 'ReplicaSets', command: 'kubectl get replicasets -o wide', show: getImages }],
    moves: [
      { id: 'delete-old', label: 'Delete the old Pods to make room', command: cluster => `kubectl delete pod ${cluster.pods.filter(pod => pod.ready).map(pod => pod.name).join(' ')}`, did: 'You delete the three Pods from the old release.',
        apply: cluster => removePods(cluster, cluster.pods.filter(pod => pod.ready).map(pod => pod.name)),
        why: 'Those three were the only ones serving, and you took them all away at once. The rollout was waiting on purpose: it keeps old Pods until the new ones are ready.' },
      { id: 'undo', label: 'Go back to the previous release', command: 'kubectl rollout undo deployment/web', did: 'You roll the Deployment back.',
        apply: cluster => {
          const old = cluster.replicaSets.find(set => set !== currentSet(cluster))!;
          old.revision = Math.max(...cluster.replicaSets.map(set => set.revision)) + 1;
          cluster.deployment.template = old.template;
        },
        why: 'The old ReplicaSet was still there with its three Pods, so going back only removed the broken one. Nobody using the app noticed.' },
      deletePod(cluster => cluster.pods.find(pod => !pod.ready)!.name, 'Delete the Pod that will not start', 'The ReplicaSet made another Pod with the same image name, and that tag does not exist. It fails the same way.'),
      restart('web', 'A restart copies the current template, spelling mistake included. You swapped one Pod that cannot start for another.'),
    ],
  },
  {
    id: 'pending-cpu', title: 'Too big to fit',
    symptom: 'The search app has been Pending since it was created.',
    goal: 'Get the Pod running.',
    ready: 1, lesson: 'm07-l01', lab: 'm07',
    start: () => build({ name: 'search', replicas: 1, template: { cpu: 64_000 } }),
    evidence: [pods, events, { label: 'CPU request', command: "kubectl get deployment search -o jsonpath='{..resources}'", show: cluster => JSON.stringify({ ...(cluster.deployment.template.cpuLimit && { limits: { cpu: String(cluster.deployment.template.cpuLimit / 1000) } }), requests: { cpu: cluster.deployment.template.cpu! < 1000 ? `${cluster.deployment.template.cpu}m` : String(cluster.deployment.template.cpu! / 1000) } }) }],
    moves: [
      { id: 'limit', label: 'Raise the CPU limit', command: 'kubectl set resources deployment/search --limits=cpu=128', did: 'You raise the CPU limit to 128.',
        apply: cluster => change(cluster, { cpuLimit: 128_000 }),
        why: 'The scheduler looks at the request, not the limit. The Pod still asks for 64 CPUs, and no node has them.' },
      { id: 'replicas', label: 'Add a second copy', command: 'kubectl scale deployment/search --replicas=2', did: 'You scale the Deployment to two.',
        apply: cluster => { cluster.deployment.replicas = 2; },
        why: 'Now two Pods are Pending for the same reason. Each one still asks for 64 CPUs on a single node.' },
      deletePod(first, 'Delete the Pod so it is scheduled again', 'The new Pod asks for the same 64 CPUs. The scheduler was not stuck. It keeps checking, and there is no node to choose.'),
      { id: 'request', label: 'Ask for less CPU', command: 'kubectl set resources deployment/search --requests=cpu=100m', did: 'You lower the CPU request to 100m, a tenth of a CPU.',
        apply: cluster => change(cluster, { cpu: 100 }),
        why: 'The request is what the scheduler sets aside for a Pod, and now a node has that much free. Someone probably wrote 64 and meant 64m.' },
    ],
  },
  {
    id: 'reserved-node', title: 'Reserved seating',
    symptom: 'worker-1 is set aside for reports, but the reports Pod cannot get on it.',
    goal: 'Run reports on worker-1, and keep the node reserved.',
    ready: 1, also: cluster => Boolean(cluster.nodes[0].taint) && cluster.pods.every(pod => pod.node === 'worker-1'), lesson: 'm07-l02', lab: 'p02',
    start: () => build({ name: 'reports', replicas: 1, template: { pool: 'reports' }, nodes: [{ name: 'worker-1', cpu: 4000, pool: 'reports', taint: 'pool=reports:NoSchedule' }, { name: 'worker-2', cpu: 4000 }] }),
    evidence: [pods, events, { label: 'Node taint', command: 'kubectl describe node worker-1', show: cluster => `Name:    worker-1\nLabels:  pool=reports\nTaints:  ${cluster.nodes[0].taint ?? '<none>'}` }, { label: 'Where the Pod wants to go', command: "kubectl get deployment reports -o jsonpath='{..nodeSelector}'", show: cluster => cluster.deployment.template.pool ? '{"pool":"reports"}' : '' }],
    moves: [
      { id: 'selector', label: 'Let the Pod run on any node', command: `kubectl patch deployment reports --type=json -p '[{"op":"remove","path":"/spec/template/spec/nodeSelector"}]'`, did: 'You remove the node selector.',
        apply: cluster => change(cluster, { pool: undefined }),
        why: 'It runs now, but on worker-2, while the node you set aside for it stays empty.' },
      { id: 'taint', label: 'Remove the taint from worker-1', command: 'kubectl taint node worker-1 pool=reports:NoSchedule-', did: 'You remove the taint.',
        apply: cluster => { cluster.nodes[0].taint = undefined; },
        why: 'Reports got in, and so can everyone else. The taint was the thing that kept the node reserved.' },
      { id: 'tolerate', label: 'Give the Pod a toleration for the taint', command: `kubectl patch deployment reports -p '{"spec":{"template":{"spec":{"tolerations":[{"key":"pool","value":"reports","effect":"NoSchedule"}]}}}}'`, did: 'You add a toleration for pool=reports.',
        apply: cluster => change(cluster, { tolerates: true }),
        why: 'The taint keeps others out, the toleration lets this Pod past it, and the node selector sends it there. A toleration alone allows a node. It does not choose one.' },
    ],
  },
  {
    id: 'crash-loop', title: 'Down again',
    symptom: 'The orders app starts, stops and starts again. Its restart count keeps climbing.',
    goal: 'Get both Pods to stay up.',
    ready: 2, lesson: 'm12-l01', lab: 'p05',
    start: () => build({ name: 'orders', replicas: 2, template: { needs: 'DATABASE_URL', probe: '/' } }),
    evidence: [pods, { label: 'Logs from the last crash', command: cluster => `kubectl logs ${first(cluster)} --previous`, show: () => 'fatal: DATABASE_URL is not set' }, { label: 'How it ended', command: cluster => `kubectl describe pod ${first(cluster)}`, show: () => 'Last State:  Terminated\n  Reason:    Error\n  Exit Code: 1' }],
    moves: [
      { id: 'memory', label: 'Give it more memory', command: 'kubectl set resources deployment/orders --limits=memory=512Mi', did: 'You set a memory limit of 512Mi.',
        apply: cluster => change(cluster, { memoryLimit: '512Mi' }),
        why: 'A Pod killed for memory says OOMKilled and exits with 137. This one says Error and 1: the app stopped by itself, and its logs say why.' },
      deletePod(first, 'Delete a Pod so it starts clean', 'The new Pod crashes too. It came from the same template, which still lacks the setting. You also reset the restart count, which was a clue.'),
      { id: 'pod-env', label: 'Add the setting to the running Pod', command: cluster => `kubectl patch pod ${first(cluster)} -p '{"spec":{"containers":[{"name":"orders","env":[{"name":"DATABASE_URL","value":"postgres://db:5432/orders"}]}]}}'`, did: 'You try to add DATABASE_URL to the Pod.',
        apply: () => 'The API server refuses: you cannot change the environment of a Pod that already exists.',
        why: 'Most of a Pod is fixed once it is created. To change it, change the template and let the Deployment make new Pods.' },
      { id: 'env', label: 'Add the setting to the Deployment', command: 'kubectl set env deployment/orders DATABASE_URL=postgres://db:5432/orders', did: 'You set DATABASE_URL in the Deployment.',
        apply: cluster => change(cluster, { env: { DATABASE_URL: 'postgres://db:5432/orders' } }),
        why: 'The log from the previous run named the missing setting. With it in the template, every new Pod starts with it.' },
    ],
  },
  {
    id: 'blocked-drain', title: 'The node that will not empty',
    symptom: 'worker-1 needs a restart. kubectl drain has been waiting for five minutes.',
    goal: 'Empty worker-1. At least two Pods must keep serving the whole time.',
    ready: 2, floor: 2, also: cluster => cluster.pods.every(pod => pod.node !== 'worker-1'), lesson: 'm10-l03',
    start: () => broken(build({ name: 'web', replicas: 2, budget: { minAvailable: 2 } }), cluster => { cluster.nodes[0].cordoned = true; cluster.draining = 'worker-1'; }),
    evidence: [pods, { label: 'Disruption budget', command: 'kubectl get pdb web', show: cluster => cluster.budget ? `NAME  MIN AVAILABLE  ALLOWED DISRUPTIONS\nweb   ${cluster.budget.minAvailable}              ${Math.max(0, cluster.endpoints.length - cluster.budget.minAvailable)}` : 'Error from server (NotFound): poddisruptionbudgets.policy "web" not found' }, { label: 'What drain says', command: 'kubectl drain worker-1 --ignore-daemonsets', show: cluster => cluster.drainRefused ? `error when evicting pods/"${cluster.pods.find(pod => pod.node === 'worker-1')?.name}"\n(will retry after 5s): Cannot evict pod as it would\nviolate the pod's disruption budget.` : 'node/worker-1 drained' }],
    moves: [
      { id: 'delete-pod', label: 'Delete the Pod on worker-1 yourself', command: cluster => `kubectl delete pod ${cluster.pods.find(pod => pod.node === 'worker-1')!.name}`, did: 'You delete the Pod on worker-1.',
        apply: cluster => removePods(cluster, [cluster.pods.find(pod => pod.node === 'worker-1')!.name]),
        why: 'The budget only guards evictions. A plain delete goes straight past it, and for a while a single Pod carried everything.' },
      { id: 'budget', label: 'Delete the disruption budget', command: 'kubectl delete pdb web', did: 'You delete the budget.',
        apply: cluster => { cluster.budget = undefined; },
        why: 'The drain went ahead and left one Pod serving. The budget was doing its job: with two Pods and two required, there was none to spare.' },
      { id: 'scale', label: 'Add a third Pod first', command: 'kubectl scale deployment/web --replicas=3', did: 'You scale the Deployment to three.',
        apply: cluster => { cluster.deployment.replicas = 3; },
        why: 'With three ready Pods, the budget can spare one. The drain was still retrying, so it carried on by itself. Scale back when the node returns.' },
    ],
  },
];
