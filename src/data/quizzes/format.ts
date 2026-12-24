export interface Choice { text: string; why: string }
export interface Question { ask: string; right: Choice; wrong: [Choice, Choice] }
export type Quizzes = Record<string, [Question, Question, Question]>;

/** Each answer is [what it says, why it is right or what it would really do]. */
export const ask = (question: string, right: [string, string], first: [string, string], second: [string, string]): Question => {
  const choice = ([text, why]: [string, string]): Choice => ({ text, why });
  return { ask: question, right: choice(right), wrong: [choice(first), choice(second)] };
};
