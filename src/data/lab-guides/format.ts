import type { Exercise, LabStep } from '../lab-format';
import type { Frame, SceneEdge, SceneNode } from '../../lib/scene-types';

export interface GuideStep {
  id: string;
  name: string;
  title: string;
  steps: (exercise: Exercise) => LabStep[];
  picture: Frame;
  caption: string;
  /** Text that the lab's scripts and commands print, so people can tell they are on track. */
  look?: string;
  /** These commands only check results, and print nothing when all is well. */
  quiet?: boolean;
  note?: string;
  /** Present on the step that holds the answer. It stays closed until someone asks for it. */
  answer?: { hint: string; picture: Frame; caption: string };
}
export type LabIconName = 'pod' | 'gone' | 'cut' | 'node' | 'disk' | 'lock' | 'loop' | 'file' | 'token';
export interface LabGuide {
  icon: LabIconName;
  /** One line for the list of labs. */
  summary: string;
  intro: string;
  steps: GuideStep[];
}
export type LabGuides = Readonly<Record<string, LabGuide>>;

type State = SceneNode['state'];
const shape = (type: SceneNode['type']) => (id: string, label: string, detail?: string, state: State = 'idle'): SceneNode =>
  ({ id, label, detail, type, state });

export const pod = shape('pod');
export const service = shape('service');
export const machine = shape('node');
export const object = shape('object');
export const storage = shape('storage');
export const component = shape('control');
export const terminal = shape('actor');
export const token = shape('token');
export const cache = shape('cache');

const line = (state: SceneEdge['state']) => (from: string, to: string, label?: string): SceneEdge => ({ from, to, label, state });
export const works = line('active');
export const linked = line('idle');
export const blocked = line('blocked');

export const picture = (nodes: SceneNode[], ...edges: SceneEdge[]): Frame => ({ title: '', narration: '', nodes, edges });

export const setup = (exercise: Exercise) => exercise.setup;
export const diagnose = (index = 0) => (exercise: Exercise) => [exercise.diagnose[index]];
export const solve = (index = 0) => (exercise: Exercise) => [exercise.solution[index]];
export const finish = (exercise: Exercise) => [...exercise.verify, ...exercise.cleanup];
/** Some labs have nothing to fix. Their solution explains what the evidence means. */
export const explainAndFinish = (exercise: Exercise) => [...exercise.solution, ...finish(exercise)];
