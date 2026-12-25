import { mergeAnswers, parseAnswers, readAnswers, saveAnswers, type Answers } from './quiz-progress';
import { finishedLabs, solvedPuzzles } from './saved-set';
import { emptyProgress, importProgress, parseProgress, readProgress, saveProgress } from './progress';

/** Everything this browser remembers, in one file. Version 1 files hold lessons only and still import. */
export interface HistoryFile {
  version: 2;
  lessons: ReturnType<typeof emptyProgress>;
  labs: string[];
  puzzles: string[];
  quiz: Answers;
}

const isList = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

export function parseHistory(text: string): HistoryFile {
  const value = JSON.parse(text) as Record<string, unknown> | null;
  if (value && typeof value === 'object' && value.version === 2) {
    const puzzles = value.puzzles ?? [];
    if (!isList(value.labs) || !isList(puzzles)) throw new Error('This progress file has an unsupported version or invalid format.');
    return { version: 2, lessons: parseProgress(JSON.stringify(value.lessons)), labs: value.labs, puzzles, quiz: parseAnswers(value.quiz ?? {}) };
  }
  return { version: 2, lessons: parseProgress(text), labs: [], puzzles: [], quiz: {} };
}

export const exportHistory = (): HistoryFile => ({ version: 2, lessons: readProgress(), labs: [...finishedLabs.read()], puzzles: [...solvedPuzzles.read()], quiz: readAnswers() });

export interface KnownIds { lessons: string[]; labs: string[]; puzzles: string[] }

/** Adds the file to what is already saved. Returns false when the browser will not keep it. */
export function importHistory(text: string, known: KnownIds): boolean {
  const file = parseHistory(text);
  const lessons = importProgress(JSON.stringify(file.lessons), readProgress(), known.lessons);
  const merge = (saved: Set<string>, added: string[], ids: string[]) => [...saved, ...added].filter(id => ids.includes(id));
  return saveProgress(lessons)
    && finishedLabs.save(merge(finishedLabs.read(), file.labs, known.labs))
    && solvedPuzzles.save(merge(solvedPuzzles.read(), file.puzzles, known.puzzles))
    && saveAnswers(mergeAnswers(readAnswers(), file.quiz, id => known.lessons.includes(id.slice(0, 7))));
}
