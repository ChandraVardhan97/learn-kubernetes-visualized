import { useEffect, useState } from 'react';
import { exportHistory, importHistory } from '../lib/history-file';
import { finishedLabs, solvedPuzzles } from '../lib/saved-set';
import { dueQuestions, readAnswers } from '../lib/quiz-progress';
import { emptyProgress, nextLesson, readProgress, type Progress } from '../lib/progress';
import type { Course } from '../data/modules';

interface Lesson { id: string; title: string; href: string; core: boolean; course: Course }
interface LabEntry { id: string; course: Course }

export default function ProgressManager({ course, lessons: allLessons, labs: allLabs, puzzles }: {
  course: Course;
  /** Both courses. Only the lessons and labs of `course` are shown. */
  lessons: Lesson[];
  labs: LabEntry[];
  puzzles: string[];
}) {
  const lessons = allLessons.filter(lesson => lesson.course === course);
  const labs = allLabs.filter(lab => lab.course === course);
  const [progress, setProgress] = useState<Progress>(emptyProgress());
  const [labsDone, setLabsDone] = useState(0);
  const [puzzlesDone, setPuzzlesDone] = useState(0);
  const [due, setDue] = useState(0);
  const [message, setMessage] = useState('');

  function refresh() {
    setProgress(readProgress());
    setDue(dueQuestions(readAnswers(), Date.now()).length);
    const finished = finishedLabs.read();
    setLabsDone(labs.filter(lab => finished.has(lab.id)).length);
    const solved = solvedPuzzles.read();
    setPuzzlesDone(puzzles.filter(id => solved.has(id)).length);
  }
  useEffect(() => {
    refresh();
    const events = ['learning-progress', 'storage', 'pageshow'];
    events.forEach(event => window.addEventListener(event, refresh));
    return () => events.forEach(event => window.removeEventListener(event, refresh));
  }, []);

  const next = nextLesson(progress, lessons, course);
  const core = lessons.filter(lesson => lesson.core);
  const completed = core.filter(lesson => progress.completed.includes(lesson.id)).length;
  const bookmarks = lessons.filter(lesson => progress.bookmarks.includes(lesson.id));

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportHistory(), null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kubernetes-visualized-progress.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Progress exported. Import this file in another browser to carry on there.');
  }

  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 1_000_000) return setMessage('Choose a progress file smaller than 1 MB.');
    try {
      const saved = importHistory(await file.text(), { lessons: allLessons.map(lesson => lesson.id), labs: allLabs.map(lab => lab.id), puzzles });
      refresh();
      setMessage(saved ? 'Progress imported and merged with your existing history.' : 'Your browser could not save this.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not read the progress file. Existing progress is unchanged.');
    }
  }

  return (
    <section className="progress-panel" aria-labelledby="progress-title">
      <div>
        <h2 id="progress-title">Your progress</h2>
        <p><strong>{completed}</strong> of {core.length} lessons{course === 'kubernetes' && <>, <strong>{puzzlesDone}</strong> of {puzzles.length} puzzles</>} and <strong>{labsDone}</strong> of {labs.length} {labs.length === 1 ? 'lab' : 'labs'} done. Saved in this browser.</p>
        <div className="learning-meter" role="progressbar" aria-label="Lessons completed" aria-valuemin={0} aria-valuemax={core.length} aria-valuenow={completed}>
          <span style={{ width: `${completed / core.length * 100}%` }} />
        </div>
        <p className="progress-links">{next && <a className="text-link" href={next.href}>Continue: {next.title}</a>}{due > 0 && <a className="text-link" href="/review/">Review {due} {due === 1 ? 'question' : 'questions'}</a>}</p>
      </div>
      <div className="progress-actions">
        <button onClick={download}>Export progress</button>
        <label className="file-button">Import progress
          <input type="file" accept=".json,application/json" onChange={event => { void upload(event.target.files?.[0]); event.target.value = ''; }} />
        </label>
      </div>
      {message && <p className="progress-message" role="status">{message}</p>}
      {bookmarks.length > 0 && (
        <div className="bookmark-list">
          <h3>Bookmarked lessons</h3>
          <ul>{bookmarks.map(lesson => <li key={lesson.id}><a href={lesson.href}>{lesson.title}</a></li>)}</ul>
        </div>
      )}
    </section>
  );
}
