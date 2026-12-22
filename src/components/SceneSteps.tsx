import { useEffect, useState, type KeyboardEvent } from 'react';
import type { Frame } from '../lib/scene-types';
import type { Beat } from '../lib/lesson-visual-types';
import ClusterPicture from './ClusterPicture';

function relation(frame: Frame) {
  const names = new Map(frame.nodes.map(node => [node.id, node.label]));
  return (frame.edges ?? []).map(edge =>
    `${names.get(edge.from)} ${edge.state === 'blocked' ? 'does not reach' : 'to'} ${names.get(edge.to)}${edge.label ? `: ${edge.label}` : ''}.`);
}

export default function SceneSteps({ frames, titles, initial = 0, beats, assumption }: {
  frames: Frame[];
  titles?: readonly string[];
  initial?: number;
  beats?: readonly Beat[];
  assumption: string;
}) {
  const [step, setStep] = useState(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => setStep(initial), [initial, frames]);
  const frame = frames[step] ?? frames[0];
  const title = (index: number) => titles?.[index] ?? frames[index].title;
  const last = step === frames.length - 1;

  function moveByKey(event: KeyboardEvent<HTMLOListElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const end = frames.length - 1;
    const next = { ArrowLeft: Math.max(step - 1, 0), ArrowRight: Math.min(step + 1, end), Home: 0, End: end }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setStep(next);
    event.currentTarget.querySelectorAll('button')[next].focus();
  }

  return (
    <div className="scene-steps">
      <ClusterPicture frames={frames} step={frames.indexOf(frame)} />
      <div className="scene-steps-bar">
        <ol className="scene-steps-list" aria-label="Steps" onKeyDown={moveByKey}>
          {frames.map((_, index) => (
            <li key={index}>
              <button type="button" disabled={!ready} aria-current={index === step ? 'step' : undefined} onClick={() => setStep(index)}>
                <span aria-hidden="true">{index + 1}</span><span className="sr-only">Step {index + 1}: {title(index)}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="scene-steps-say" aria-live="polite" aria-atomic="true">
          <h4>{title(step)}</h4>
          <p>{frame.narration}</p>
        </div>
        <div className="scene-steps-move">
          <button type="button" className="scene-back" disabled={!ready || step === 0} onClick={() => setStep(step - 1)}>Back</button>
          <button type="button" className="scene-next" disabled={!ready} onClick={() => setStep(last ? 0 : step + 1)}>{last ? 'Start again' : 'Next step'}</button>
        </div>
      </div>
      <details className="scene-steps-text">
        <summary>Read all the steps as text</summary>
        <ol aria-label="Visual explanation">
          {frames.map((item, index) => (
            <li key={index}>
              <strong>{title(index)}</strong>
              <p>{item.narration}</p>
              {relation(item).map(line => <p key={line}>{line}</p>)}
            </li>
          ))}
        </ol>
        {beats && <>
          <p><strong>Who does what</strong></p>
          <ul>{beats.map(([from, action, to, result], index) => <li key={index}>{from} → {to}: {action}. {result}</li>)}</ul>
        </>}
        <p>{assumption}</p>
      </details>
    </div>
  );
}
