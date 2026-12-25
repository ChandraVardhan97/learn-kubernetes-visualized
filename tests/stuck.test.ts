import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { labPages } from '../src/data/lab-guides';
import { modules } from '../src/data/modules';
import { puzzles } from '../src/data/puzzles';
import { explain, type Finding } from '../src/lib/stuck/causes';
import { parseDescription, readRefusals } from '../src/lib/stuck/describe';

// Real output from Kubernetes 1.37, made by scripts/pod-samples.sh.
const sample = (name: string) => readFileSync(`src/data/describe-samples/${name}.txt`, 'utf8');
const names = readdirSync('src/data/describe-samples').map(file => file.replace('.txt', ''));
const found = (text: string): Finding => {
  const answer = explain(text);
  if (answer.kind !== 'found') throw new Error(`Expected a finding, got ${answer.kind}`);
  return answer.finding;
};

describe('Why is my Pod stuck?', () => {
  it('names the cause of every broken Pod from a real cluster', () => {
    const causes = names.filter(name => !['healthy', 'finished'].includes(name)).map(name => [name, found(sample(name)).id]);
    expect(Object.fromEntries(causes)).toEqual({
      // No node takes the Pod.
      cpu: 'cpu', memory: 'memory', resource: 'resource', selector: 'selector', taint: 'taint', volume: 'claim', device: 'device',
      'pod-limit': 'pod-limit', spread: 'spread', ports: 'ports', zone: 'zone', cordoned: 'cordoned', 'no-nodes': 'cordoned',
      // The containers cannot start yet.
      network: 'network', pulling: 'pulling', init: 'init', mount: 'mount', 'multi-attach': 'multi-attach',
      image: 'image', 'pull-secret': 'image', config: 'config', nonroot: 'nonroot', command: 'command',
      // The containers start, and something goes wrong.
      crash: 'crash', oom: 'oom', liveness: 'liveness', startup: 'liveness', readiness: 'readiness', gate: 'gate', failed: 'failed', deadline: 'failed',
      // The Pod is lost, removed or on its way out.
      evicted: 'evicted', 'disk-limit': 'evicted', 'node-down': 'node-down', 'node-gone': 'node-down', terminating: 'terminating', stopping: 'terminating',
    });
    expect(new Set(causes.map(([, id]) => id)).size).toBe(30);
  });
  it('links to a lesson and an exercise that exist', () => {
    for (const { lesson, practice } of names.filter(name => !['healthy', 'finished'].includes(name)).map(name => found(sample(name)))) {
      expect(modules.some(module => lesson.startsWith(`${module.id}-`))).toBe(true);
      if (practice) expect('lab' in practice ? labPages.some(page => page.id === practice.lab) : puzzles.some(puzzle => puzzle.id === practice.puzzle)).toBe(true);
    }
  });
  it('says so when a Pod is healthy, and when it does not know', () => {
    expect(explain(sample('healthy')).kind).toBe('healthy');
    expect(explain(sample('finished')).kind).toBe('finished');
    const odd = sample('cpu').replace(/0\/3 nodes are available: .*/, '0/3 nodes are available: 3 node(s) had a problem nobody has seen before.');
    expect(explain(odd)).toMatchObject({ kind: 'unknown', warning: expect.stringContaining('nobody has seen') });
    expect(explain('NAME   READY   STATUS\nweb   0/1   Pending').kind).toBe('not-describe');
    expect(explain('hello').kind).toBe('not-describe');
    expect(explain('  ').kind).toBe('empty');
  });
  it('turns a list of Pods into the next command', () => {
    const list = 'NAME                   READY   STATUS             RESTARTS      AGE\napi-1                  1/1     Running            0             5m\njob-1                  0/1     Completed          0             5m\nweb-7d9c5b6f4-x2x9k    0/1     CrashLoopBackOff   4 (20s ago)   3m';
    expect(explain(`$ kubectl get pods\r\n${list}`)).toMatchObject({ kind: 'not-describe', next: 'kubectl describe pod web-7d9c5b6f4-x2x9k' });
    expect(explain('NAMESPACE   NAME    READY   STATUS    RESTARTS   AGE\nshop        web-1   0/1     Running   0          3m')).toMatchObject({ next: 'kubectl -n shop describe pod web-1' });
    const fine = explain('NAME    READY   STATUS    RESTARTS   AGE\nweb-1   1/1     Running   0          3m');
    expect(fine).toMatchObject({ kind: 'not-describe', hint: expect.stringContaining('none of them looks stuck') });
    expect(fine).not.toHaveProperty('next');
  });
  it('blames the shortage and not the taint that every control plane has', () => {
    const older = sample('cpu').replace(/0\/3 nodes are available: .*/, "0/6 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, 2 node(s) didn't match Pod's node affinity/selector, 3 Insufficient cpu. preemption: 0/6 nodes are available: 6 Preemption is not helpful for scheduling.");
    const finding = found(older);
    expect(finding.id).toBe('cpu');
    expect(finding.picture.nodes.map(node => node.detail)).toEqual(['Pending', 'Taint node-role.kubernetes.io/control-plane', 'Labels do not match', 'Not enough CPU left']);
    expect(readRefusals(finding.evidence!).refusals.map(item => item.nodes)).toEqual([1, 2, 3]);
  });
  it('explains the larger group when labels and taints both rule out nodes', () => {
    const mixed = (labels: number, taints: number) => sample('cpu').replace(/0\/3 nodes are available: .*/, `0/${labels + taints} nodes are available: ${labels} node(s) didn't match Pod's node affinity/selector, ${taints} node(s) had untolerated taint(s). preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.`);
    expect(found(mixed(1, 2))).toMatchObject({ id: 'taint', means: expect.stringContaining('the other 1 node either') });
    expect(found(mixed(2, 1))).toMatchObject({ id: 'selector', means: expect.stringContaining('1 node also has a taint') });
  });
  it('tells variants of one cause apart', () => {
    expect(found(sample('pull-secret')).title).toContain('Secret regcred');
    expect(found(sample('no-nodes')).title).toBe('The cluster has no nodes');
    expect(found(sample('disk-limit')).title).toContain('more disk than it may');
    expect(found(sample('evicted')).title).toContain('The node ran short');
    expect(found(sample('stopping')).title).toContain('still has time');
    expect(found(sample('node-gone')).means).toContain('marked for deletion');
    const full = sample('network').replace(/plugin type="ptp" failed.*/, 'plugin type="aws-cni" failed (add): add cmd: failed to assign an IP address to container');
    expect(found(full).title).toBe('There is no free IP address for this Pod');
    const older = sample('multi-attach').replace(/Waiting for detach for volume "([^"]+)" .*/, 'Multi-Attach error for volume "$1" Volume is already exclusively attached to one node and can\'t be attached to another');
    expect(found(older).id).toBe('multi-attach');
  });
  it('does not repeat trouble that is over', () => {
    // The node had network trouble or a slow download first, and then the container started.
    const later = sample('healthy').replace(/^( +Normal +Scheduled.*)$/m, '$1\n  Warning  FailedCreatePodSandBox  60s  kubelet  Failed to create pod sandbox: network is not ready');
    expect(explain(later).kind).toBe('healthy');
    // Ready is False here because the containers are not ready, so the node is fine.
    expect(found(sample('readiness')).id).toBe('readiness');
  });
  it('reads text that was indented or copied with its command', () => {
    const copied = `$ kubectl describe pod crash\r\n${sample('crash')}`.split('\n').map(line => `    ${line}`).join('\r\n');
    expect(found(copied).id).toBe('crash');
    expect(parseDescription(sample('cpu') + '\n\n' + sample('image'))!.pods).toBe(2);
  });
  it('sends people to the Deployment, and to a failing init container first', () => {
    const owned = sample('crash').replace(/^IP: /m, 'Controlled By:  ReplicaSet/orders-7d9c5b6f4\nIP: ');
    expect(found(owned).fix).toContain('Deployment orders');
    const init = sample('crash').replace(/^Containers:/m, 'Init Containers:') .replace(/^Conditions:/m, 'Containers:\n  app:\n    Image:  nginx\n    State:  Waiting\n      Reason:  PodInitializing\n    Ready:  False\n    Restart Count:  0\nConditions:');
    expect(found(init).title).toContain('init container web');
  });
  it('never repeats an environment value', () => {
    const secret = sample('crash').replace('Environment:    <none>', 'Environment:\n      DB_PASSWORD:  hunter2');
    expect(JSON.stringify(explain(secret))).not.toContain('hunter2');
  });
});
