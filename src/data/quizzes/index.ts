import { advancedQuizzes } from './advanced';
import type { Quizzes } from './format';
import { foundationQuizzes } from './foundations';
import { inferenceQuizzes } from './inference';
import { intermediateQuizzes } from './intermediate';

export type { Choice, Question } from './format';

export const quizzes: Quizzes = { ...foundationQuizzes, ...intermediateQuizzes, ...advancedQuizzes, ...inferenceQuizzes };

/** Names a question in saved progress, so its place in the list must not change. */
export const questionId = (lesson: string, index: number) => `${lesson}-q${index + 1}`;
