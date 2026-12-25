import type { Move, Puzzle } from '../../data/puzzles';
import { removePods, settle, traffic, type Cluster, type Step } from './cluster';

export type Outcome = 'solved' | 'undone' | 'rule broken' | 'still broken' | 'refused';
export interface Result { steps: Step[]; outcome: Outcome }

const settled = (cluster: Cluster) => settle(cluster).at(-1)?.cluster ?? cluster;

function works(puzzle: Puzzle, cluster: Cluster) {
  const ready = cluster.pods.filter(pod => pod.ready && pod.owner).length;
  return traffic(cluster) === 'works' && cluster.endpoints.length > 0 && (puzzle.also?.(cluster) ?? true) && ready >= puzzle.ready && cluster.pods.every(pod => pod.owner);
}

/** Plays one move to its end. When the app works, the game deletes a Pod to see whether the repair lasts. */
export function play(puzzle: Puzzle, move: Move, start = puzzle.start()): Result {
  const cluster = structuredClone(start);
  const refused = move.apply(cluster);
  if (refused) return { steps: [{ by: 'You', text: move.did, cluster: start }, { by: 'API server', text: refused, cluster: start }], outcome: 'refused' };

  const steps: Step[] = [{ by: 'You', text: move.did, cluster }, ...settle(cluster)];
  const end = steps.at(-1)!.cluster;
  if (puzzle.floor && steps.some(step => step.cluster.endpoints.length < puzzle.floor!)) return { steps, outcome: 'rule broken' };
  if (traffic(end) !== 'works') return { steps, outcome: 'still broken' };

  // Pods that nothing owns go first: they are the repairs that do not last.
  const target = end.pods.find(pod => !pod.owner && end.endpoints.includes(pod.name))?.name ?? end.endpoints[0];
  const after = structuredClone(end);
  removePods(after, [target]);
  const solved = works(puzzle, end);
  if (!solved && end.pods.every(pod => pod.owner)) {
    const ruleBroken = puzzle.also && !puzzle.also(end) && end.pods.every(pod => pod.ready);
    return { steps, outcome: ruleBroken ? 'rule broken' : 'still broken' };
  }
  steps.push({ by: 'The game', text: `To see whether your repair lasts, the game deletes ${target}.`, cluster: after }, ...settle(after));
  return { steps, outcome: solved && works(puzzle, settled(after)) ? 'solved' : 'undone' };
}
