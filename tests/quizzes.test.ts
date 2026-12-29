import { describe, expect, it } from 'vitest';
import { modules } from '../src/data/modules';
import { quizzes } from '../src/data/quizzes';
import { dueQuestions, mergeAnswers, nextAnswer, parseAnswers } from '../src/lib/quiz-progress';

const day = 86_400_000;

describe('quizzes', () => {
  it('has three questions for every lesson, each with three different answers', () => {
    const lessons = modules.flatMap(module => module.lessons.map((_, index) => `${module.id}-l0${index + 1}`));
    expect(Object.keys(quizzes).sort()).toEqual(lessons.sort());
    for (const [lesson, questions] of Object.entries(quizzes)) {
      expect(questions, lesson).toHaveLength(3);
      for (const { ask, right, wrong } of questions) expect(new Set([right, ...wrong].map(choice => choice.text)).size, ask).toBe(3);
    }
  });
  it('brings missed questions back first and known ones later each time', () => {
    const once = nextAnswer(undefined, true, 0);
    const twice = nextAnswer(once, true, 0);
    const missed = nextAnswer(twice, false, 0);
    const answers = { once, twice, missed };
    expect(dueQuestions(answers, 0)).toEqual(['missed']);
    expect(dueQuestions(answers, 2 * day)).toEqual(['missed', 'once']);
    expect(dueQuestions(answers, 7 * day)).toEqual(['missed', 'once', 'twice']);
    expect(nextAnswer(missed, true, 0).streak).toBe(1);
  });
  it('keeps the newer answer on import and drops what it does not know', () => {
    const old = { right: true, streak: 1, at: 1 };
    const fresh = { right: false, streak: 0, at: 2 };
    expect(mergeAnswers({ a: old, b: fresh }, { a: fresh, b: old, c: old }, id => id !== 'c')).toEqual({ a: fresh, b: fresh });
    expect(parseAnswers({ a: old, bad: { right: 'yes' }, worse: null })).toEqual({ a: old });
    expect(() => parseAnswers([])).toThrow();
  });
});
