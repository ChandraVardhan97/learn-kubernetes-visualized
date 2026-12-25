import { matchLabel, table } from './text';
import { currentSet, refusal, type Cluster, type Pod } from './cluster';

/** What the matching kubectl command would show, kept to the lines that matter. */
const restarts = (pod: Pod) => pod.status === 'CrashLoopBackOff' ? '4 (30s ago)' : '0';

export const getPods = (cluster: Cluster, labels = false) => cluster.pods.length
  ? table(
    ['NAME', 'READY', 'STATUS', 'RESTARTS', labels ? 'LABELS' : 'NODE'],
    cluster.pods.map(pod => [pod.name, pod.ready ? '1/1' : '0/1', pod.status === 'Starting' ? 'ContainerCreating' : pod.status, restarts(pod), labels ? matchLabel(pod.app) : pod.node ?? '<none>']),
  )
  : 'No resources found in default namespace.';

export const getReplicaSets = (cluster: Cluster) => table(
  ['NAME', 'DESIRED', 'CURRENT', 'READY'],
  cluster.replicaSets.map(set => {
    const pods = cluster.pods.filter(pod => pod.owner === set.name);
    return [set.name, String(set.replicas), String(pods.length), String(pods.filter(pod => pod.ready).length)];
  }),
);

export const getImages = (cluster: Cluster) => table(
  ['NAME', 'DESIRED', 'READY', 'IMAGES'],
  cluster.replicaSets.map(set => [set.name, String(set.replicas), String(cluster.pods.filter(pod => pod.owner === set.name && pod.ready).length), set.template.image]),
);

export const getDeployment = (cluster: Cluster) => {
  const { name, replicas } = cluster.deployment;
  const set = currentSet(cluster);
  const pods = cluster.pods.filter(pod => pod.owner && cluster.replicaSets.some(item => item.name === pod.owner));
  const ready = String(pods.filter(pod => pod.ready).length);
  return table(['NAME', 'READY', 'UP-TO-DATE', 'AVAILABLE'], [[name, `${ready}/${replicas}`, String(pods.filter(pod => pod.owner === set?.name).length), ready]]);
};

export function describeService({ service, endpoints }: Cluster) {
  const shown = endpoints.map((_, index) => `10.244.${index % 2 + 1}.${index + 4}:${service.targetPort}`);
  return [`Name:        ${service.name}`, `Selector:    ${matchLabel(service.selector)}`, `Port:        <unset>  ${service.port}/TCP`, `TargetPort:  ${service.targetPort}/TCP`, `Endpoints:   ${shown.join(',')}`].join('\n').trimEnd();
}

export function schedulingEvent(cluster: Cluster) {
  const pod = cluster.pods.find(item => !item.node);
  if (!pod) return 'No warnings.';
  const reasons = new Map<string, number>([['node(s) had untolerated taint(s)', 1]]);
  for (const node of cluster.nodes) {
    const reason = refusal(cluster, pod, node) ?? 'node(s) were available';
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }
  const total = cluster.nodes.length + 1;
  return `Status:  Pending\nEvents:\n  Warning  FailedScheduling  0/${total} nodes are available:\n    ${[...reasons].map(([reason, number]) => `${number} ${reason}`).join(', ')}.`;
}
