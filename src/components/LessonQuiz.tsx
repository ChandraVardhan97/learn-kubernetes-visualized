import { useEffect, useState } from 'react';
import type { Question } from '../data/quizzes';
import QuizQuestion from './QuizQuestion';

export default function LessonQuiz({ lesson, questions }: { lesson: string; questions: Question[] }) {
  const [hydrated, setHydrated] = useState(false);
  const [answers, setAnswers] = useState<boolean[]>([]);
  useEffect(() => setHydrated(true), []);
  const right = answers.filter(Boolean).length;
  return (
    <section className="lesson-quiz" id="quiz" aria-labelledby="quiz-title" data-ui data-pagefind-ignore>
      <h2 id="quiz-title">Test yourself</h2>
      {questions.map((question, index) => <QuizQuestion key={index} id={`${lesson}-q${index + 1}`} question={question} disabled={!hydrated} onAnswer={result => setAnswers([...answers, result])} />)}
      {answers.length === questions.length && (
        <p className="quiz-result">{right === questions.length ? 'All right.' : `${right} of ${questions.length} right.`} These questions come back on the <a href="/review/">Review page</a>, {right === questions.length ? 'in a few days' : 'starting with the ones you missed'}.</p>
      )}
    </section>
  );
}
