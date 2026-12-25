/**
 * Plays every puzzle move on a real cluster and compares the result with the game.
 * Run it against the disposable lab cluster only: `node --import tsx scripts/check-puzzles.ts [puzzle-id ...]`.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { puzzles, type Puzzle } from '../src/data/puzzles';
import { traffic, type Cluster, type Template } from '../src/lib/puzzles/cluster';
import { play } from '../src/lib/puzzles/play';

const context = ['--context', 'kind-kv-lab'];
const realNode = (name: string) => name.replace('worker-1', 'kv-lab-worker').replace('worker-2', 'kv-lab-worker2');
const sleep = (ms: number) => new Promise(done => setTimeout(done, ms));

function kubectl(args: string[], input?: string) {
  const result = spawnSync('kubectl', [...context, ...args], { encoding: 'utf8', input, timeout: 120_000 });
  return { ok: result.status === 0, out: result.stdout.trim(), err: result.stderr.trim() };
}
function must(args: string[], input?: string) {
  const result = kubectl(args, input);
  assert(result.ok, `kubectl ${args.join(' ')}: ${result.err}`);
  return result.out;
}

/** Reads go through one `kubectl proxy`. Starting kubectl for each of them overloads a small laptop. */
const proxy = spawn('kubectl', [...context, 'proxy', '--port=8017'], { stdio: 'ignore' });
async function list(path: string) {
  const response = await fetch(`http://127.0.0.1:8017/${path}`);
  assert(response.ok, `GET ${path}: ${response.status}`);
  return (await response.json() as { items: any[] }).items;
}

function podSpec(name: string, template: Template) {
  return {
    terminationGracePeriodSeconds: 1,
    ...(template.pool && { nodeSelector: { pool: template.pool } }),
    containers: [{
      name, image: template.image,
      ...(template.needs && { command: ['sh', '-c', `test -n "$${template.needs}" || { echo 'fatal: ${template.needs} is not set'; exit 1; }; exec nginx -g 'daemon off;'`] }),
      ports: [{ containerPort: template.containerPort ?? 80 }],
      ...(template.probe && { readinessProbe: { httpGet: { path: template.probe, port: 80 }, periodSeconds: 1 } }),
      ...(template.cpu && { resources: { requests: { cpu: `${template.cpu}m` } } }),
    }],
  };
}
function manifests(cluster: Cluster) {
  const { deployment: { name, replicas }, replicaSets: [{ template }], service, budget } = cluster;
  return [
    { apiVersion: 'apps/v1', kind: 'Deployment', metadata: { name }, spec: { replicas, selector: { matchLabels: { app: name } }, template: { metadata: { labels: { app: name } }, spec: podSpec(name, template) } } },
    { apiVersion: 'v1', kind: 'Service', metadata: { name }, spec: { selector: { app: service.selector }, ports: [{ port: service.port, targetPort: service.targetPort }] } },
    { apiVersion: 'v1', kind: 'Pod', metadata: { name: 'client' }, spec: { terminationGracePeriodSeconds: 1, tolerations: [{ operator: 'Exists' }], containers: [{ name: 'client', image: 'busybox:1.37.0', command: ['sleep', '1d'] }] } },
    ...(budget ? [{ apiVersion: 'policy/v1', kind: 'PodDisruptionBudget', metadata: { name }, spec: { minAvailable: budget.minAvailable, selector: { matchLabels: { app: name } } } }] : []),
  ].map(item => JSON.stringify(item)).join('\n---\n');
}

interface RealPod { name: string; ready: boolean; owned: boolean; node?: string }
async function realPods(namespace: string): Promise<RealPod[]> {
  return (await list(`api/v1/namespaces/${namespace}/pods`))
    .filter((pod: any) => pod.metadata.name !== 'client' && !pod.metadata.deletionTimestamp)
    .map((pod: any) => ({
      name: pod.metadata.name, node: pod.spec.nodeName, owned: Boolean(pod.metadata.ownerReferences?.length),
      ready: Boolean(pod.status.conditions?.some((item: any) => item.type === 'Ready' && item.status === 'True')),
    }));
}
async function serving(namespace: string, service: string): Promise<string[]> {
  return (await list(`apis/discovery.k8s.io/v1/namespaces/${namespace}/endpointslices?labelSelector=kubernetes.io/service-name=${service}`))
    .flatMap((slice: any) => slice.endpoints ?? []).filter((end: any) => end.conditions.ready).map((end: any) => end.targetRef.name);
}
const requestWorks = (namespace: string, cluster: Cluster) =>
  kubectl(['-n', namespace, 'exec', 'client', '--', 'wget', '-qO', '/dev/null', '-T', '3', `http://${cluster.service.name}:${cluster.clientPort}`]).ok;

interface Facts { pods: number; ready: number; unowned: number; endpoints: number; works: boolean; onWorker1: number }
const modelFacts = (cluster: Cluster): Facts => ({
  pods: cluster.pods.length, ready: cluster.pods.filter(pod => pod.ready).length, unowned: cluster.pods.filter(pod => !pod.owner).length,
  endpoints: cluster.endpoints.length, works: traffic(cluster) === 'works',
  onWorker1: cluster.draining || cluster.nodes[0].pool ? cluster.pods.filter(pod => pod.node === 'worker-1').length : 0,
});
async function realFacts(namespace: string, cluster: Cluster): Promise<Facts> {
  const pods = await realPods(namespace);
  return {
    pods: pods.length, ready: pods.filter(pod => pod.ready).length, unowned: pods.filter(pod => !pod.owned).length,
    endpoints: (await serving(namespace, cluster.service.name)).length, works: requestWorks(namespace, cluster),
    onWorker1: cluster.draining || cluster.nodes[0].pool ? pods.filter(pod => pod.node === 'kv-lab-worker').length : 0,
  };
}
const same = (a: Facts, b: Facts) => JSON.stringify(a) === JSON.stringify(b);

/** Waits for the expected state and for it to hold. Reports the fewest ready Pods behind the Service on the way. */
async function reach(namespace: string, expected: Cluster) {
  const want = modelFacts(expected);
  let lowest = Infinity;
  let got: Facts | undefined;
  for (let started = Date.now(), held = 0; Date.now() - started < 90_000;) {
    for (let sample = 0; sample < 5; sample++) {
      lowest = Math.min(lowest, (await serving(namespace, expected.service.name)).length);
      await sleep(200);
    }
    got = await realFacts(namespace, expected);
    held = same(got, want) ? held + 1 : 0;
    if (held >= 3) return { lowest };
  }
  throw new Error(`expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
}

async function check(puzzle: Puzzle, index: number, chosen: number) {
  const start = puzzle.start();
  const move = puzzle.moves[chosen];
  const result = play(puzzle, move, start);
  const namespace = `kv-puzzle-${index}-${chosen}`;
  let drain: ChildProcess | undefined;
  must(['create', 'namespace', namespace]);
  must(['-n', namespace, 'wait', '--for=create', 'serviceaccount/default', '--timeout=60s']);
  try {
    if (start.nodes[0].taint) {
      must(['label', 'node', 'kv-lab-worker', `pool=${start.nodes[0].pool}`, '--overwrite']);
      must(['taint', 'node', 'kv-lab-worker', start.nodes[0].taint, '--overwrite']);
    }
    must(['-n', namespace, 'apply', '-f', '-'], manifests(start));
    must(['-n', namespace, 'wait', '--for=condition=Ready', 'pod/client', '--timeout=90s']);
    const { deployment } = start;
    if (deployment.template.image !== start.replicaSets[0].template.image) {
      must(['-n', namespace, 'rollout', 'status', `deployment/${deployment.name}`, '--timeout=90s']);
      must(['-n', namespace, 'set', 'image', `deployment/${deployment.name}`, `${deployment.name}=${deployment.template.image}`]);
    }
    if (puzzle.id === 'missing-pod') must(['-n', namespace, 'rollout', 'status', `deployment/${deployment.name}`, '--timeout=90s']);
    else await reach(namespace, { ...start, draining: undefined });
    if (start.draining) {
      drain = spawn('kubectl', [...context, 'drain', 'kv-lab-worker', '--ignore-daemonsets', '--delete-emptydir-data', '--force', '--pod-selector', `app=${deployment.name}`], { stdio: 'ignore' });
      await sleep(4000);
      await reach(namespace, start);
    }
    if (process.env.SHOW) for (const command of process.env.SHOW.split(';')) console.log(kubectl(['-n', namespace, ...command.split(' ')]).out);

    // The game's Pod names stand for real Pods in the same situation.
    const free = await realPods(namespace);
    let commands = typeof move.command === 'string' ? move.command : move.command(start);
    for (const pod of start.pods) {
      const place = free.findIndex(item => item.ready === pod.ready && (!start.draining || item.node === realNode(pod.node!)));
      if (place >= 0) commands = commands.replaceAll(pod.name, free.splice(place, 1)[0].name);
    }
    for (const set of start.replicaSets) {
      const real = JSON.parse(must(['-n', namespace, 'get', 'replicasets', '-o', 'json'])).items.find((item: any) => item.metadata.annotations['deployment.kubernetes.io/revision'] === String(set.revision));
      commands = commands.replaceAll(set.name, real?.metadata.name ?? set.name);
    }
    if (puzzle.id === 'missing-pod') must(['-n', namespace, 'delete', 'pod', (await realPods(namespace)).at(-1)!.name, '--wait=false']);
    for (const command of commands.split('\n').filter(line => !line.includes('--watch'))) {
      const run = spawnSync('bash', ['-c', realNode(command).replace(/^kubectl /, `kubectl --context kind-kv-lab -n ${namespace} `).replace('delete pod', 'delete --wait=false pod')], { encoding: 'utf8' });
      if (result.outcome === 'refused') {
        assert.notEqual(run.status, 0, 'the API server accepted a change the game refuses');
        console.log(`PASS ${puzzle.id}/${move.id} refused: ${run.stderr.trim().split('\n')[0].slice(0, 260)}`);
        return;
      }
      assert.equal(run.status, 0, `${command}: ${run.stderr}`);
    }

    const chaos = result.steps.findIndex(step => step.by === 'The game');
    const before = result.steps[(chaos < 0 ? result.steps.length : chaos) - 1].cluster;
    const { lowest } = await reach(namespace, before);
    if (puzzle.floor && result.outcome === 'solved') assert(lowest >= puzzle.floor, `only ${lowest} Pods were serving, and the rule is ${puzzle.floor}`);
    if (chaos >= 0) {
      const behind = await serving(namespace, start.service.name);
      const pods = await realPods(namespace);
      const target = pods.find(pod => !pod.owned && behind.includes(pod.name))?.name ?? behind[0];
      must(['-n', namespace, 'delete', 'pod', target, '--wait=false']);
      await sleep(500);
      await reach(namespace, result.steps.at(-1)!.cluster);
    }
    console.log(`PASS ${puzzle.id}/${move.id} ${result.outcome}${puzzle.floor ? `, fewest serving ${lowest}` : ''}`);
  } finally {
    drain?.kill();
    if (start.nodes[0].taint) {
      kubectl(['taint', 'node', 'kv-lab-worker', `${start.nodes[0].taint}-`]);
      kubectl(['label', 'node', 'kv-lab-worker', 'pool-']);
    }
    if (start.draining) kubectl(['uncordon', 'kv-lab-worker']);
    kubectl(['delete', 'namespace', namespace, '--wait=false']);
  }
}

await sleep(2000);
const only = process.argv.slice(2);
const failures: string[] = [];
for (const [index, puzzle] of puzzles.entries()) {
  if (only.length && !only.includes(puzzle.id)) continue;
  for (const chosen of puzzle.moves.keys()) {
    try {
      await check(puzzle, index, chosen);
    } catch (error) {
      failures.push(`${puzzle.id}/${puzzle.moves[chosen].id}`);
      console.error(`FAIL ${puzzle.id}/${puzzle.moves[chosen].id}: ${error instanceof Error ? error.message : error}`);
    }
  }
}
console.log(failures.length ? `Different from the real cluster: ${failures.join(', ')}` : 'Every move ended the way the game says.');
process.exitCode = failures.length ? 1 : 0;
proxy.kill();
