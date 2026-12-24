/** What this browser remembers about quiz answers, and when a question should come back. */
export interface Answer { right: boolean; /** How often in a row it was answered correctly. */ streak: number; at: number }
export type Answers = Record<string, Answer>;

const key = 'kubernetes-visualized:quiz:v1';
const day = 24 * 60 * 60 * 1000;
/** Days until a question comes back, after one, two or more correct answers in a row. */
const waits = [2, 7, 21];

export function parseAnswers(value: unknown): Answers {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('This progress file has an unsupported version or invalid format.');
  return Object.fromEntries(Object.entries(value).flatMap(([id, item]: [string, unknown]) => {
    const { right, streak, at } = (item ?? {}) as Partial<Answer>;
    return typeof right === 'boolean' && Number.isInteger(streak) && streak! >= 0 && Number.isFinite(at) ? [[id, { right, streak: streak!, at: at! }]] : [];
  }));
}
export function readAnswers(): Answers {
  try {
    return parseAnswers(JSON.parse(localStorage.getItem(key) ?? '{}'));
  } catch {
    return {};
  }
}
/** Returns false when the browser will not keep the change. */
export function saveAnswers(answers: Answers): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(answers));
    return true;
  } catch {
    return false;
  }
}
export function nextAnswer(before: Answer | undefined, right: boolean, now: number): Answer {
  return { right, streak: right ? (before?.streak ?? 0) + 1 : 0, at: now };
}
export function record(id: string, right: boolean, now = Date.now()): boolean {
  const answers = readAnswers();
  return saveAnswers({ ...answers, [id]: nextAnswer(answers[id], right, now) });
}
/** Missed questions are due at once. The others wait longer each time. */
export function dueAt({ right, streak, at }: Answer): number {
  return right ? at + waits[Math.min(streak, waits.length) - 1] * day : at;
}
export function dueQuestions(answers: Answers, now: number): string[] {
  return Object.entries(answers).filter(([, answer]) => dueAt(answer) <= now).sort(([, a], [, b]) => Number(a.right) - Number(b.right) || a.at - b.at).map(([id]) => id);
}
/** Keeps the newer answer when two browsers know the same question. */
export function mergeAnswers(saved: Answers, added: Answers, known: (id: string) => boolean): Answers {
  const merged = { ...saved };
  for (const [id, answer] of Object.entries(added)) if (known(id) && !(merged[id]?.at >= answer.at)) merged[id] = answer;
  return merged;
}
