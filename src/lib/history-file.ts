import { finishedLabs, saveFinishedLabs } from './lab-progress';
import { emptyProgress, importProgress, parseProgress, readProgress, saveProgress } from './progress';

/** Everything this browser remembers, in one file. Version 1 files hold lessons only and still import. */
export interface HistoryFile {
  version: 2;
  lessons: ReturnType<typeof emptyProgress>;
  labs: string[];
}

const isList = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

export function parseHistory(text: string): HistoryFile {
  const value = JSON.parse(text) as Record<string, unknown> | null;
  if (value && typeof value === 'object' && value.version === 2) {
    if (!isList(value.labs)) throw new Error('This progress file has an unsupported version or invalid format.');
    return { version: 2, lessons: parseProgress(JSON.stringify(value.lessons)), labs: value.labs };
  }
  return { version: 2, lessons: parseProgress(text), labs: [] };
}

export const exportHistory = (): HistoryFile => ({ version: 2, lessons: readProgress(), labs: [...finishedLabs()] });

export interface KnownIds { lessons: string[]; labs: string[] }

/** Adds the file to what is already saved. Returns false when the browser will not keep it. */
export function importHistory(text: string, known: KnownIds): boolean {
  const file = parseHistory(text);
  const lessons = importProgress(JSON.stringify(file.lessons), readProgress(), known.lessons);
  const labs = [...finishedLabs(), ...file.labs].filter(id => known.labs.includes(id));
  return saveProgress(lessons) && saveFinishedLabs(labs);
}
