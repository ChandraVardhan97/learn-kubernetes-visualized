import { advancedLabs, buildLabs, intruderLab, lockLabs, recoveryLab } from './advanced-labs';
import { capstoneLabs } from './capstone-labs';
import { foundationLabs } from './foundation-labs';
import { inferenceClusterLabs } from './inference-cluster-labs';
import { inferenceLabs } from './inference-labs';
import { intermediateLabs } from './intermediate-labs';
import { moduleLabFiles } from './lab-files';
import type { Lab } from './lab-format';
import { modules } from './modules';
import { operationsLab } from './operations-labs';
import { practiceLabs } from './practice-labs';
import { serviceLab } from './service-lab';

const moduleExercises = [...foundationLabs, serviceLab, ...intermediateLabs, ...advancedLabs];

const position = ({ moduleId }: Lab) => modules.findIndex(module => module.id === moduleId);

/** These labs run simulated model servers in Docker, and no model. */
const simulated = new Set(['m46']);

/** One lab for each module of the course, in course order. */
export const moduleLabs: Lab[] = [
  operationsLab,
  ...moduleExercises.map(exercise => ({
    id: exercise.id,
    moduleId: exercise.id,
    files: moduleLabFiles[exercise.id],
    exercises: exercise.id === 'm18' ? [exercise, recoveryLab] : [exercise],
  })),
  { id: 'm28', moduleId: 'm28', files: moduleLabFiles.m28, exercises: buildLabs },
  { id: 'm29', moduleId: 'm29', files: moduleLabFiles.m29, exercises: lockLabs },
  { id: 'm30', moduleId: 'm30', files: moduleLabFiles.m30, exercises: [intruderLab] },
  { id: 'm20', moduleId: 'm20', files: moduleLabFiles.m20, exercises: capstoneLabs },
  ...inferenceLabs.map(exercise => ({ id: exercise.id, moduleId: exercise.id, files: moduleLabFiles[exercise.id], exercises: [exercise], dockerOnly: true as const, ...(simulated.has(exercise.id) && { simulator: true as const }) })),
  ...inferenceClusterLabs,
].sort((a, b) => position(a) - position(b));
const all = [...moduleLabs, ...practiceLabs];

/** These two end with everything deleted, so a check could not tell "done" from "never started". */
const leavesNothing = new Set(['m14', 'm20-platform']);
export const checkable = (exercise: { id: string }) => !leavesNothing.has(exercise.id);
export const checkCommand = (lab: Pick<Lab, 'exercises'>, exercise: { id: string }) => `bash check.sh${lab.exercises.length > 1 ? ` ${exercise.id}` : ''}`;
export const labs: Lab[] = all.map(lab => lab.exercises.some(checkable) ? { ...lab, files: [...lab.files, 'check.sh'] } : lab);
export const labDownloadPaths = ['README.md', 'LICENSE.txt', 'kind.yaml', 'setup.sh', 'lab-env.sh', ...labs.flatMap(lab => lab.files.map(file => lab.id + '/' + file))];
