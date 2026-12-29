import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { Scene } from '../lib/scene-types';
import type { VisualStory } from '../lib/lesson-visual-types';
import { getPilot } from '../lib/pilot-scenes';
import PilotScene from './PilotScene';
import CurriculumExercise, { HpaRequestComparison } from './CurriculumExercise';
import MechanismExperiment, { type ExperimentKind } from './MechanismExperiment';
import CodeBlock from './CodeBlock';
import type { EventTrace } from '../data/event-traces';
import TraceExplorer from './TraceExplorer';
import SceneSteps from './SceneSteps';

type Selection = { variant?: string; step?: number };

function readSelection(scene: Scene, search: string): Selection {
  const query = new URLSearchParams(search);
  if (query.get('scene') !== scene.id) return {};

  const variantId = query.get('variant');
  const variant = scene.variants?.find(entry => entry.id === variantId);
  if (variantId && variantId !== 'default' && !variant) return {};

  const savedStep = query.get('step');
  const number = Number(savedStep);
  const frames = variant?.frames ?? scene.frames;
  const step = savedStep !== null && savedStep.trim() && Number.isSafeInteger(number) && number >= 0
    ? Math.min(number, frames.length - 1)
    : undefined;
  return { variant: variant?.id, step };
}

function caseLink(sceneId: string, variant: string) {
  return '?' + new URLSearchParams({ scene: sceneId, variant }) + '#scene-' + sceneId;
}

export default function CurriculumScene({ scene, story, experiment, eventTrace }: {
  scene: Scene;
  story?: VisualStory;
  experiment?: ExperimentKind;
  eventTrace?: EventTrace;
}) {
  const [selection, setSelection] = useState<Selection>({});
  const content = useRef<HTMLDivElement>(null);
  const caseHeading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const pilot = getPilot(scene.id);

  useEffect(() => {
    const update = () => setSelection(readSelection(scene, window.location.search));
    update();
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, [scene]);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    const target = caseHeading.current ?? content.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [selection]);

  function selectCase(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const link = new URL(event.currentTarget.href);
    if (link.href !== window.location.href) window.history.pushState(null, '', link);
    moveFocus.current = true;
    setSelection(readSelection(scene, link.search));
  }

  const variant = scene.variants?.find(entry => entry.id === selection.variant);
  const otherVariants = scene.variants?.filter(entry => entry.id !== selection.variant) ?? [];
  const caseOpen = !!variant || selection.step !== undefined;
  const frames = variant?.frames ?? scene.frames;
  const codeFrames = frames.flatMap(frame => frame.code ? [{ title: frame.title, code: frame.code }] : []);
  const run = story?.run;
  const trace = caseOpen ? undefined : eventTrace;

  return (
    <>
      <div className="lesson-visual-content" ref={content} tabIndex={-1}>
        {caseOpen ? (
          <section className="pilot-scene lesson-visual-case" aria-labelledby={scene.id + '-case-title'}>
            <div className="lesson-case-header">
              <h4 id={scene.id + '-case-title'} tabIndex={-1} ref={caseHeading}>
                {variant?.label ?? 'One step of this drawing'}
              </h4>
              <a href={caseLink(scene.id, 'default')} onClick={selectCase}>Back to the main visual</a>
            </div>
            <p className="lesson-case-description">{variant?.description ?? scene.description}</p>
            {story?.exercise === 'hpa' && variant?.id === 'failure' && <HpaRequestComparison />}
            <SceneSteps frames={frames} initial={selection.step} assumption={scene.assumption} />
          </section>
        ) : pilot ? (
          <PilotScene id={scene.id} pilot={pilot} />
        ) : story?.exercise ? (
          <div className="pilot-scene">
            <CurriculumExercise kind={story.exercise} />
            <p className="lesson-visual-note">{scene.assumption}</p>
          </div>
        ) : (
          <SceneSteps frames={frames} titles={story?.panels} beats={run?.beats} assumption={scene.assumption} />
        )}
      </div>
      {(codeFrames.length > 0 || otherVariants.length > 0 || experiment || trace) && (
        <div className="lesson-visual-extras">
          {trace && <TraceExplorer sceneId={scene.id} trace={trace} />}
          {experiment && <MechanismExperiment kind={experiment} />}
          {codeFrames.length > 0 && (
            <details>
              <summary>See the YAML and commands</summary>
              {codeFrames.map(frame => <div key={frame.title}><p>{frame.title}</p><CodeBlock code={frame.code} /></div>)}
            </details>
          )}
          {otherVariants.length > 0 && (
            <details>
              <summary>See another case</summary>
              <ul>
                {otherVariants.map(entry => (
                  <li key={entry.id}>
                    <a href={caseLink(scene.id, entry.id)} onClick={selectCase}>
                      {entry.label}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}
