/**
 * A small, honest model of the controllers the puzzles need. Each call to `advance` lets one controller act once.
 * tests/puzzles.test.ts pins its behaviour, and scripts/check-puzzles compares every move with a real cluster.
 */
export interface Template {
  app: string;
  image: string;
  /** The port the process really listens on. */
  listens: number;
  containerPort?: number;
  /** Path the readiness probe asks for. The app answers only on `/`. */
  probe?: string;
  /** Millicores. */
  cpu?: number;
  cpuLimit?: number;
  /** The app exits at once when it needs a variable that is not set. */
  needs?: string;
  env?: Record<string, string>;
  memoryLimit?: string;
  pool?: string;
  tolerates?: boolean;
  /** Changes on `kubectl rollout restart`, which is how a restart becomes a new template. */
  restarted?: boolean;
}
export type PodStatus = 'Pending' | 'Starting' | 'Running' | 'ImagePullBackOff' | 'CrashLoopBackOff';
export interface Pod { name: string; app: string; template: Template; owner?: string; node?: string; status: PodStatus; ready: boolean; reason?: string }
export interface ReplicaSet { name: string; revision: number; replicas: number; template: Template }
export interface Node { name: string; cpu: number; pool?: string; taint?: string; cordoned?: boolean }
export interface Cluster {
  deployment: { name: string; replicas: number; template: Template };
  replicaSets: ReplicaSet[];
  pods: Pod[];
  nodes: Node[];
  service: { name: string; selector: string; port: number; targetPort: number };
  /** The port that clients of the Service already use. */
  clientPort: number;
  /** Names of the ready Pods that the Service sends traffic to. */
  endpoints: string[];
  budget?: { minAvailable: number };
  draining?: string;
  drainRefused?: boolean;
  /** How many Pod names have been handed out. */
  made: number;
}
export type Actor = 'You' | 'Deployment controller' | 'ReplicaSet controller' | 'Scheduler' | 'Kubelet' | 'EndpointSlice controller' | 'Drain' | 'API server' | 'The game';
export interface Step { by: Actor; text: string; cluster: Cluster }

const goodImage = 'nginx:1.28.0-alpine';
const suffixes = ['x7k2p', 'm4qzt', 'b9wfd', 'h6vns', 'r2jlc', 'k8tgx', 'w5pbm', 'd3znr', 'q7hfs', 'v4xcj', 'g6mtw', 'z9kbd', 'n2rvq', 'f8lps', 'j5wdh', 't3gzk'];
const hashes = ['6f9c8d7b5', '7d4b59f8c', '59c7f6bd4', '84d6cb79f'];

export const sameTemplate = (a: Template, b: Template) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
export const owned = (cluster: Cluster, set: ReplicaSet) => cluster.pods.filter(pod => pod.owner === set.name);
const list = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
const names = (items: { name: string }[]) => list(items.map(item => item.name));
const count = (n: number, word: string) => `${['no', 'one', 'two', 'three', 'four', 'five'][n] ?? n} ${word}${n === 1 ? '' : 's'}`;

export function currentSet(cluster: Cluster) {
  return cluster.replicaSets.find(set => sameTemplate(set.template, cluster.deployment.template));
}

export function newPod(cluster: Cluster, template: Template, prefix: string, owner?: string): Pod {
  const pod: Pod = { name: `${prefix}-${suffixes[cluster.made % suffixes.length]}`, app: template.app, template, owner, status: 'Pending', ready: false };
  cluster.made += 1;
  cluster.pods.push(pod);
  return pod;
}

/** Ready Pods whose label matches the Service. */
const matching = (cluster: Cluster) => cluster.pods.filter(pod => pod.ready && pod.app === cluster.service.selector).map(pod => pod.name);

export function removePods(cluster: Cluster, gone: string[]) {
  cluster.pods = cluster.pods.filter(pod => !gone.includes(pod.name));
  cluster.endpoints = cluster.endpoints.filter(name => !gone.includes(name));
}

function deploymentController(cluster: Cluster): string | undefined {
  const { replicas, template } = cluster.deployment;
  const others = cluster.replicaSets.filter(set => !sameTemplate(set.template, template) && set.replicas > 0);
  let target = currentSet(cluster);
  const total = cluster.replicaSets.reduce((sum, set) => sum + set.replicas, 0);
  const room = replicas + 1 - total;
  if (!target) {
    const revision = Math.max(...cluster.replicaSets.map(set => set.revision)) + 1;
    target = { name: `${cluster.deployment.name}-${hashes[(revision - 1) % hashes.length]}`, revision, replicas: Math.min(1, Math.max(0, room)), template };
    cluster.replicaSets.push(target);
    return `The Pod template changed, so it creates a new ReplicaSet${target.replicas ? ' and asks it for one Pod' : ''}. The old Pods stay for now.`;
  }
  if (!others.length) {
    if (target.replicas === replicas) return;
    const text = target.replicas < replicas
      ? `It raises the ReplicaSet from ${target.replicas} to ${replicas}.`
      : `The Deployment still asks for ${replicas}, so it sets the ReplicaSet back from ${target.replicas} to ${replicas}.`;
    target.replicas = replicas;
    return text;
  }
  // A rolling update with the default limits: one Pod extra, and none missing for a small Deployment.
  const notReady = (set: ReplicaSet) => set.replicas - owned(cluster, set).filter(pod => pod.ready).length;
  const spare = total - replicas - notReady(target);
  const said: string[] = [];
  if (spare > 0) {
    // Pods that never became ready go first.
    const broken = others.find(set => notReady(set) > 0);
    const old = broken ?? others[0];
    const removed = Math.min(spare, broken ? notReady(broken) : old.replicas);
    old.replicas -= removed;
    said.push(`the other ReplicaSet for ${count(removed, 'Pod')} fewer`);
  }
  if (target.replicas < replicas && (room > 0 || said.length)) {
    target.replicas += 1;
    said.push('the new one for one more');
  }
  return said.length ? `It asks ${said.join(' and ')}.` : undefined;
}

function replicaSetController(cluster: Cluster): string | undefined {
  for (const set of cluster.replicaSets) {
    const strays = owned(cluster, set).filter(pod => pod.app !== set.template.app);
    if (strays.length) {
      strays.forEach(pod => { pod.owner = undefined; });
      return `${names(strays)} no longer has the label it looks for, so it lets that Pod go.`;
    }
  }
  const said: string[] = [];
  for (const set of cluster.replicaSets) {
    const have = owned(cluster, set);
    if (have.length > set.replicas) {
      const gone = have.sort((a, b) => Number(a.ready) - Number(b.ready)).slice(0, have.length - set.replicas);
      removePods(cluster, gone.map(pod => pod.name));
      said.push(`${cluster.replicaSets.length > 1 ? 'One' : 'It'} wants ${set.replicas} and counts ${have.length}, so it deletes ${names(gone)}.`);
    } else if (have.length < set.replicas) {
      const made = Array.from({ length: set.replicas - have.length }, () => newPod(cluster, set.template, set.name, set.name));
      said.push(`${said.length ? 'The other' : 'It'} wants ${set.replicas} and counts ${have.length}, so it creates ${names(made)}.`);
    }
  }
  return said.join(' ') || undefined;
}

const cpuFree = (cluster: Cluster, node: Node) => node.cpu - cluster.pods.filter(pod => pod.node === node.name).reduce((sum, pod) => sum + (pod.template.cpu ?? 0), 0);

/** Why this node cannot take the Pod, in the scheduler's own words. */
export function refusal(cluster: Cluster, pod: Pod, node: Node): string | undefined {
  if (node.cordoned) return 'node(s) were unschedulable';
  if (pod.template.pool && node.pool !== pod.template.pool) return "node(s) didn't match Pod's node affinity/selector";
  if (node.taint && !pod.template.tolerates) return 'node(s) had untolerated taint(s)';
  if (cpuFree(cluster, node) < (pod.template.cpu ?? 0)) return 'Insufficient cpu';
}

function scheduler(cluster: Cluster): string | undefined {
  const waiting = cluster.pods.filter(pod => !pod.node);
  const placed: string[] = [];
  for (const pod of waiting) {
    const fits = cluster.nodes.filter(node => !refusal(cluster, pod, node));
    if (!fits.length) continue;
    const load = (node: Node) => cluster.pods.filter(other => other.node === node.name).length;
    const node = fits.reduce((best, item) => load(item) < load(best) ? item : best);
    Object.assign(pod, { node: node.name, status: 'Starting', reason: undefined });
    placed.push(`${pod.name} on ${node.name}`);
  }
  if (placed.length) return `It puts ${list(placed)}.`;
  const stuck = waiting.filter(pod => !pod.reason);
  if (!stuck.length) return;
  const reasons = [...new Set(cluster.nodes.map(node => refusal(cluster, stuck[0], node)!))];
  stuck.forEach(pod => { pod.reason = reasons.join(', '); });
  return `No node can take ${names(stuck)}, so it stays Pending.`;
}

function kubelet(cluster: Cluster): string | undefined {
  const starting = cluster.pods.filter(pod => pod.status === 'Starting');
  if (!starting.length) return;
  const { template } = starting[0];
  const group = starting.filter(pod => sameTemplate(pod.template, template));
  const set = (change: Partial<Pod>) => group.forEach(pod => Object.assign(pod, change));
  if (template.image !== goodImage) {
    set({ status: 'ImagePullBackOff', reason: `cannot find ${template.image}` });
    return `It cannot pull ${template.image} for ${names(group)}. The registry has no such tag.`;
  }
  if (template.needs && !template.env?.[template.needs]) {
    set({ status: 'CrashLoopBackOff', reason: 'exits with code 1' });
    return `It starts ${names(group)}, but the app exits with an error every time. It waits longer before each restart.`;
  }
  if (template.probe && template.probe !== '/') {
    set({ status: 'Running', reason: 'probe gets 404' });
    return `It starts ${names(group)}, but the readiness probe gets a 404, so ${group.length > 1 ? 'they are' : 'it is'} not ready.`;
  }
  set({ status: 'Running', ready: true, reason: undefined });
  return `It starts ${names(group)}, and ${group.length > 1 ? 'they are' : 'it is'} ready.`;
}

function endpointSliceController(cluster: Cluster): string | undefined {
  const wanted = matching(cluster);
  const added = wanted.filter(name => !cluster.endpoints.includes(name));
  if (wanted.length === cluster.endpoints.length && !added.length) return;
  cluster.endpoints = wanted;
  return wanted.length ? `The Service now has ${count(wanted.length, 'ready Pod')} to send traffic to.` : 'The Service has no ready Pods left to send traffic to.';
}

function drain(cluster: Cluster): string | undefined {
  if (!cluster.draining) return;
  const here = cluster.pods.filter(pod => pod.node === cluster.draining && pod.owner);
  if (!here.length) return;
  if (cluster.budget && matching(cluster).length <= cluster.budget.minAvailable) {
    if (cluster.drainRefused) return;
    cluster.drainRefused = true;
    return `It asks to evict ${here[0].name}. The API server says no, because the budget wants ${cluster.budget.minAvailable} ready Pods.`;
  }
  cluster.drainRefused = false;
  removePods(cluster, [here[0].name]);
  return `It evicts ${here[0].name} from ${cluster.draining}.`;
}

const controllers: [Actor, (cluster: Cluster) => string | undefined][] = [
  ['EndpointSlice controller', endpointSliceController],
  ['Deployment controller', deploymentController],
  ['ReplicaSet controller', replicaSetController],
  ['Scheduler', scheduler],
  ['Kubelet', kubelet],
  ['Drain', drain],
];

/** The next thing any controller would do, or nothing when the cluster has settled. */
export function advance(cluster: Cluster): Step | undefined {
  for (const [by, act] of controllers) {
    const next = structuredClone(cluster);
    const text = act(next);
    if (text) return { by, text, cluster: next };
  }
}

export function settle(cluster: Cluster): Step[] {
  const steps: Step[] = [];
  for (let step = advance(cluster); step; step = advance(step.cluster)) {
    steps.push(step);
    if (steps.length > 40) throw new Error('The puzzle cluster never settles');
  }
  return steps;
}

/** What a client sees when it calls the Service on the port it already uses. */
export function traffic(cluster: Cluster): 'works' | 'no backends' | 'wrong port' | 'refused' {
  if (cluster.clientPort !== cluster.service.port) return 'wrong port';
  if (!cluster.endpoints.length) return 'no backends';
  return cluster.pods.some(pod => cluster.endpoints.includes(pod.name) && pod.template.listens !== cluster.service.targetPort) ? 'refused' : 'works';
}

/** A settled cluster to start a puzzle from. */
export function build(options: { name: string; replicas: number; template?: Partial<Template>; nodes?: Node[]; service?: Partial<Cluster['service']> } & Partial<Pick<Cluster, 'budget'>>): Cluster {
  const template: Template = { app: options.name, image: goodImage, listens: 80, ...options.template };
  const cluster: Cluster = {
    deployment: { name: options.name, replicas: options.replicas, template },
    replicaSets: [{ name: `${options.name}-${hashes[0]}`, revision: 1, replicas: options.replicas, template }],
    pods: [], nodes: options.nodes ?? [{ name: 'worker-1', cpu: 4000 }, { name: 'worker-2', cpu: 4000 }],
    service: { name: options.name, selector: options.name, port: 80, targetPort: 80, ...options.service },
    clientPort: 80, endpoints: [], budget: options.budget, made: 0,
  };
  return settle(cluster).at(-1)?.cluster ?? cluster;
}
