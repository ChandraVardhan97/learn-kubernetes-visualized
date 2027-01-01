import type { Exercise } from '../lab-format';
import { labs } from '../labs';
import { courseOf, getModule, type Course } from '../modules';
import { advancedGuides } from './advanced';
import type { LabGuides } from './format';
import { inferenceClusterGuides } from './inference-cluster';
import { operationsGuides } from './operations';
import { foundationGuides } from './foundations';
import { inferenceGuides } from './inference';
import { intermediateGuides } from './intermediate';
import { practiceGuides } from './practice';

export type { GuideStep, LabGuide } from './format';

export const labGuides: LabGuides = { ...foundationGuides, ...intermediateGuides, ...advancedGuides, ...practiceGuides, ...operationsGuides, ...inferenceClusterGuides, ...inferenceGuides };

/** Every exercise, in course order, with the lab folder it lives in. */
export const labPages = labs.flatMap(lab => lab.exercises.map((exercise: Exercise, index) => ({
  id: exercise.id,
  exercise,
  guide: labGuides[exercise.id],
  lab,
  module: getModule(lab.moduleId),
  siblings: lab.exercises.length > 1 ? lab.exercises : [],
  position: index,
})));

export const labPagesOf = (course: Course) => labPages.filter(page => courseOf(page.module) === course);

/** Lessons and old links name either an exercise or the folder that holds it. */
export function labHref(id: string) {
  const page = labPages.find(item => item.id === id) ?? labPages.find(item => item.lab.id === id);
  return page ? `/labs/${page.id}/` : '/labs/';
}

/** Commands that only talk to a tool. Anything with checks, loops or variables keeps its protective subshell. */
const plain = /^(kubectl|docker run|python3 [\w.-]+\.py|bash [\w.-]+\.sh|docker port)\b/;

/** The bundle wraps several commands in a strict subshell. Where it is safe, show just the commands. */
export function readableCommand(command: string): string {
  const lines = command.match(/^\(\n  set -euo pipefail\n([\s\S]*)\n\)$/)?.[1].replace(/^  /gm, '').split('\n');
  const body = lines?.every(line => plain.test(line) && !/[|;&]|\$\(/.test(line.replace(/'[^']*'/g, ''))) ? lines.join('\n') : command;
  return lines && body === command ? command : body.replaceAll(' -n kv-lab ', ' -n kv-lab \\\n  ');
}
