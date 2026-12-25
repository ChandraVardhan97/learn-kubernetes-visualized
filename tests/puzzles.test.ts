import { describe, expect, it } from 'vitest';
import { puzzles } from '../src/data/puzzles';
import { build, settle, traffic } from '../src/lib/puzzles/cluster';
import { play } from '../src/lib/puzzles/play';

const outcomes = Object.fromEntries(puzzles.map(puzzle => [puzzle.id, Object.fromEntries(puzzle.moves.map(move => [move.id, play(puzzle, move).outcome]))]));

describe('puzzles', () => {
  it('each has exactly one repair that lasts', () => {
    for (const [id, moves] of Object.entries(outcomes)) expect(Object.values(moves).filter(outcome => outcome === 'solved'), id).toHaveLength(1);
  });
  it('lets hand repairs work for a moment and then come undone', () => {
    expect(outcomes['no-endpoints'].relabel).toBe('undone');
    expect(outcomes['missing-pod'].run).toBe('undone');
    expect(outcomes['five-pods'].run).toBe('undone');
  });
  it('notices when a repair works but takes capacity or protection away', () => {
    expect(outcomes['blocked-drain']).toEqual({ 'delete-pod': 'rule broken', budget: 'rule broken', scale: 'solved' });
    expect(outcomes['stuck-rollout']['delete-old']).toBe('rule broken');
    expect(outcomes['reserved-node'].taint).toBe('rule broken');
  });
  it('starts settled, so nothing changes until the player acts', () => {
    for (const puzzle of puzzles.filter(item => item.id !== 'missing-pod')) expect(settle(puzzle.start()), puzzle.id).toEqual([]);
  });
});

describe('the puzzle cluster', () => {
  it('never drops below the wanted number of ready Pods during a rolling update', () => {
    const cluster = build({ name: 'web', replicas: 3 });
    cluster.deployment.template = { ...cluster.deployment.template, containerPort: 8080 };
    const steps = settle(cluster);
    for (const step of steps) expect(step.cluster.endpoints.length).toBeGreaterThanOrEqual(3);
    const end = steps.at(-1)!.cluster;
    expect(end.replicaSets.map(set => set.replicas)).toEqual([0, 3]);
    expect(end.pods).toHaveLength(3);
  });
  it('sends requests only to ready Pods with the right label, on the port they listen on', () => {
    expect(traffic(build({ name: 'web', replicas: 1 }))).toBe('works');
    expect(traffic(build({ name: 'web', replicas: 1, service: { selector: 'other' } }))).toBe('no backends');
    expect(traffic(build({ name: 'web', replicas: 1, template: { probe: '/healthz' } }))).toBe('no backends');
    expect(traffic(build({ name: 'web', replicas: 1, service: { targetPort: 8080 } }))).toBe('refused');
  });
});
