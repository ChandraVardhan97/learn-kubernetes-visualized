import { advancedLabs, recoveryLab } from './advanced-labs';
import { capstoneLabs } from './capstone-labs';
import { furtherLabs } from './further-labs';
import { foundationLabs } from './foundation-labs';
import { intermediateLabs } from './intermediate-labs';
import { moduleLabFiles } from './lab-files';
import type { Lab } from './lab-format';
import { practiceLabs } from './practice-labs';
import { serviceLab } from './service-lab';

const moduleExercises = [...foundationLabs, serviceLab, ...intermediateLabs, ...advancedLabs];

export const moduleLabs: Lab[] = [
  ...moduleExercises.map(exercise => ({
    id: exercise.id,
    moduleId: exercise.id,
    files: moduleLabFiles[exercise.id],
    exercises: exercise.id === 'm18' ? [exercise, recoveryLab] : [exercise],
  })),
  { id: 'm20', moduleId: 'm20', files: moduleLabFiles.m20, exercises: capstoneLabs },
];
const all = [...moduleLabs, ...practiceLabs, ...furtherLabs];

/** These two end with everything deleted, so a check could not tell "done" from "never started". */
const leavesNothing = new Set(['m14', 'm20-platform']);
export const checkable = (exercise: { id: string }) => !leavesNothing.has(exercise.id);
export const checkCommand = (lab: Pick<Lab, 'exercises'>, exercise: { id: string }) => `bash check.sh${lab.exercises.length > 1 ? ` ${exercise.id}` : ''}`;
export const labs: Lab[] = all.map(lab => lab.exercises.some(checkable) ? { ...lab, files: [...lab.files, 'check.sh'] } : lab);
export const labDownloadPaths = ['README.md', 'LICENSE.txt', 'kind.yaml', 'setup.sh', 'lab-env.sh', ...labs.flatMap(lab => lab.files.map(file => lab.id + '/' + file))];
