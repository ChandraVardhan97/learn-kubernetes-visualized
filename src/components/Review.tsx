import { useEffect, useRef, useState } from 'react';
import { quizzes } from '../data/quizzes';
import { dueAt, dueQuestions, readAnswers } from '../lib/quiz-progress';
import QuizQuestion from './QuizQuestion';

const perRound = 10;
const find = (id: string) => {
  const [, lesson, number] = id.match(/^(m\d\d-l\d\d)-q(\d)$/) ?? [];
  return quizzes[lesson]?.[Number(number) - 1];
};

export default function Review({ lessons }: { lessons: Record<string, { title: string; href: string }> }) {
  const [round, setRound] = useState<string[]>();
  const [waiting, setWaiting] = useState(0);
  const [later, setLater] = useState<number>();
  const [at, setAt] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [right, setRight] = useState(0);
  const place = useRef<HTMLHeadingElement>(null);

  function begin() {
    const answers = readAnswers();
    const due = dueQuestions(answers, Date.now()).filter(find);
    setRound(due.slice(0, perRound));
    setWaiting(due.length);
    setLater(Object.values(answers).map(dueAt).filter(time => time > Date.now()).sort((a, b) => a - b)[0]);
    setAt(0);
    setRight(0);
    setAnswered(false);
  }
  useEffect(begin, []);
  if (!round) return <p>Looking for your questions.</p>;

  const id = round[at];
  if (!id) {
    const done = round.length > 0;
    const days = later && Math.max(1, Math.ceil((later - Date.now()) / 86_400_000));
    return (
      <div className="review-empty">
        <h2 ref={place} tabIndex={-1}>{done ? `${right} of ${round.length} right` : later ? 'Nothing to review today' : 'No questions yet'}</h2>
        {done && waiting > round.length
          ? <button type="button" className="button primary" onClick={begin}>Review more</button>
          : <p>{days ? `Your next questions come back in ${days === 1 ? 'one day' : `${days} days`}.` : 'Answer the questions at the end of a lesson, and they will come back here later.'}</p>}
        <p><a className="button" href="/curriculum/">Go to the lessons</a></p>
      </div>
    );
  }
  const lesson = lessons[id.slice(0, 7)];
  function next() {
    setAt(at + 1);
    setAnswered(false);
    setTimeout(() => place.current?.focus(), 0);
  }
  return (
    <div className="review-card">
      <h2 ref={place} tabIndex={-1}>Question {at + 1} of {round.length}</h2>
      <QuizQuestion key={id + at} id={id} question={find(id)!} onAnswer={result => { setAnswered(true); if (result) setRight(right + 1); }} />
      <div className="review-actions">
        {answered && <button type="button" className="button primary" onClick={next}>{at + 1 < round.length ? 'Next question' : 'Finish'}</button>}
        <p>From <a href={lesson.href}>{lesson.title}</a></p>
      </div>
    </div>
  );
}
