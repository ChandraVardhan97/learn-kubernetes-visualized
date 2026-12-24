import { useState } from 'react';
import type { Choice, Question } from '../data/quizzes';
import { record } from '../lib/quiz-progress';

/** A steady order that differs from question to question, so the right answer has no usual place. */
function order(id: string, { right, wrong }: Question): Choice[] {
  const choices = [right, ...wrong];
  const seed = [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
  return choices.map((_, index) => choices[(index * (seed % 2 + 1) + seed % 3) % 3]);
}

export default function QuizQuestion({ id, question, disabled, onAnswer }: { id: string; question: Question; disabled?: boolean; onAnswer?: (right: boolean) => void }) {
  const [picked, setPicked] = useState<Choice>();
  const choices = order(id, question);
  function pick(choice: Choice) {
    if (picked) return;
    setPicked(choice);
    record(id, choice === question.right);
    onAnswer?.(choice === question.right);
  }
  return (
    <fieldset className="quiz-question" data-answered={Boolean(picked) || undefined}>
      <legend>{question.ask}</legend>
      <ul>
        {choices.map(choice => {
          const state = !picked ? undefined : choice === question.right ? 'right' : choice === picked ? 'wrong' : 'other';
          return (
            <li key={choice.text} data-state={state}>
              <button type="button" disabled={disabled} aria-disabled={Boolean(picked) || undefined} aria-pressed={picked ? choice === picked : undefined} onClick={() => pick(choice)}>
                <span className="quiz-mark" aria-hidden="true">{state === 'right' ? '✓' : state === 'wrong' ? '✕' : ''}</span>
                <span>{choice.text}{state === 'right' && <span className="sr-only"> (right answer)</span>}{state === 'wrong' && <span className="sr-only"> (your answer, wrong)</span>}</span>
              </button>
              {picked && <p>{choice.why}</p>}
            </li>
          );
        })}
      </ul>
      <p className="sr-only" role="status">{picked && (picked === question.right ? `Right. ${picked.why}` : `Not quite. ${picked.why} The right answer: ${question.right.text}. ${question.right.why}`)}</p>
    </fieldset>
  );
}
