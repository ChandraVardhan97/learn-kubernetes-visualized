import { useMemo, useRef, useState } from 'react';
import cpu from '../data/describe-samples/cpu.txt?raw';
import crash from '../data/describe-samples/crash.txt?raw';
import image from '../data/describe-samples/image.txt?raw';
import readiness from '../data/describe-samples/readiness.txt?raw';
import { explain, type Finding } from '../lib/stuck/causes';
import ClusterPicture from './ClusterPicture';

export interface Link { title: string; href: string }
interface Links { lessons: Record<string, Link>; labs: Record<string, Link>; puzzles: Record<string, Link> }

const examples = [
  { label: 'Stuck in Pending', text: cpu }, { label: 'ImagePullBackOff', text: image },
  { label: 'CrashLoopBackOff', text: crash }, { label: 'Running, not ready', text: readiness },
];

function Found({ finding, links }: { finding: Finding; links: Links }) {
  const lesson = links.lessons[finding.lesson];
  const practice = finding.practice && ('lab' in finding.practice ? links.labs[finding.practice.lab] : links.puzzles[finding.practice.puzzle]);
  return (
    <div className="stuck-found">
      <figure>
        <ClusterPicture frames={[finding.picture]} step={0} only="down" />
        <figcaption>{finding.caption}</figcaption>
      </figure>
      <div>
        <p>{finding.means}</p>
        {finding.evidence && <><h3>Where it says so</h3><blockquote>{finding.evidence}</blockquote></>}
        <h3>What to do</h3>
        <p>{finding.fix}</p>
        <pre tabIndex={0} role="region" aria-label="Commands to run next"><code>{finding.commands.join('\n')}</code></pre>
        <h3>Learn why</h3>
        <ul>
          <li>Lesson: <a href={lesson.href}>{lesson.title}</a></li>
          {practice && <li>{'lab' in finding.practice! ? 'Lab' : 'Puzzle'}: <a href={practice.href}>{practice.title}</a></li>}
        </ul>
      </div>
    </div>
  );
}

export default function StuckPod({ links }: { links: Links }) {
  const [text, setText] = useState('');
  const result = useRef<HTMLElement>(null);
  const answer = useMemo(() => explain(text), [text]);

  function show(next: string) {
    setText(next);
    // The answer can be below the fold, so bring it into view once it is there.
    requestAnimationFrame(() => result.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }

  return (
    <>
      <div className="stuck-input">
        <ol className="stuck-steps">
          <li>
            <h2>Find the Pod</h2>
            <p>List your Pods in your terminal. Look for one that is not Running, or shows 0/1 under READY.</p>
            <pre tabIndex={0} role="region" aria-label="Command that lists your Pods"><code>kubectl get pods</code></pre>
          </li>
          <li>
            <h2>Ask what happened to it</h2>
            <p>Put the name of that Pod in place of &lt;name&gt;.</p>
            <pre tabIndex={0} role="region" aria-label="Command that describes one Pod"><code>kubectl describe pod &lt;name&gt;</code></pre>
          </li>
          <li>
            <h2>Paste it in the box</h2>
            <p id="stuck-help">Copy everything that command printed, down to the last line under Events. One error message is not enough. The explanation appears below the box.</p>
          </li>
        </ol>
        <div>
          <textarea
            aria-label="What kubectl describe pod printed" aria-describedby="stuck-help stuck-private" rows={12} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off"
            placeholder={'Paste here. It looks like this:\n\nName:         web-x2x9k\nNamespace:    default\n…\nEvents:\n  Warning  BackOff  34s  …'}
            value={text} onChange={event => setText(event.target.value)}
            onPaste={event => {
              const box = event.currentTarget;
              event.preventDefault();
              show(text.slice(0, box.selectionStart) + event.clipboardData.getData('text') + text.slice(box.selectionEnd));
            }}
          />
          <div className="stuck-examples">
            <span>No broken Pod? Try one of ours:</span>
            {examples.map(({ label, text: example }) => <button key={label} type="button" onClick={() => show(example)}>{label}</button>)}
            {text && <button type="button" onClick={() => setText('')}>Clear</button>}
          </div>
          <p className="stuck-private" id="stuck-private">Your text stays in this browser. It is not sent or saved.</p>
        </div>
      </div>
      <section className="stuck-answer" ref={result} aria-live="polite" aria-label="Answer">
        {'pod' in answer && answer.pod.pods > 1 && <p className="stuck-more">The text holds {answer.pod.pods} Pods. This is about the first one, {answer.pod.name}.</p>}
        {answer.kind === 'found' && <><h2>{answer.finding.title}</h2><Found finding={answer.finding} links={links} /></>}
        {answer.kind === 'not-describe' && <>
          <h2>{answer.next ? 'One more command to run' : 'This is not the right text yet'}</h2>
          <p>{answer.hint}</p>
          {answer.next && <pre tabIndex={0} role="region" aria-label="Command to run next"><code>{answer.next}</code></pre>}
        </>}
        {answer.kind === 'healthy' && <>
          <h2>This Pod is not stuck</h2>
          <p>{answer.pod.name} runs, and all of its containers are ready. {answer.restarts > 0 && `One of them has restarted ${answer.restarts === 1 ? 'once' : `${answer.restarts} times`}, so look at its logs with --previous. `}If requests still fail, look at the Service in front of it.</p>
          <p>Lesson: <a href={links.lessons['m06-l03'].href}>{links.lessons['m06-l03'].title}</a></p>
        </>}
        {answer.kind === 'finished' && <>
          <h2>This Pod has done its work</h2>
          <p>{answer.pod.name} ran to the end without an error. That is what the Pod of a Job should do, and it is not started again. If it should keep running, use a Deployment instead. If kubectl get pods shows it as Terminating, a finalizer holds it.</p>
          <p>Lesson: <a href={links.lessons['m10-l02'].href}>{links.lessons['m10-l02'].title}</a></p>
        </>}
        {answer.kind === 'unknown' && <>
          <h2>This page does not recognise the cause</h2>
          {answer.warning ? <><p>The last warning is the best place to start:</p><blockquote>{answer.warning}</blockquote></> : <p>There is no warning in the events. Kubernetes only keeps them for about an hour, so an old problem may have none left.</p>}
          <p>Lesson: <a href={links.lessons['m12-l01'].href}>{links.lessons['m12-l01'].title}</a></p>
        </>}
      </section>
    </>
  );
}
