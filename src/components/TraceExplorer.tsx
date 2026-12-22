import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { EventTrace, TraceActor, TraceEvent } from '../data/event-traces';
import type { Playback } from '../lib/pilot-scenes';
import { Shape } from './ClusterPicture';
import { Demonstration } from './PilotScene';

const eventLength = 1750;

function eventLink(sceneId: string, eventId: string) {
  return '?' + new URLSearchParams({ scene: sceneId, event: eventId }) + '#trace-' + sceneId;
}

function CopyEventLink({ href, disabled }: { href: string; disabled: boolean }) {
  const [result, setResult] = useState<{ href: string; manualUrl?: string }>();
  const feedback = result?.href === href ? result : undefined;

  async function copyEventLink() {
    const url = new URL(href, window.location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      setResult({ href });
    } catch {
      setResult({ href, manualUrl: url });
    }
  }

  return (
    <div className="trace-share">
      <button type="button" onClick={copyEventLink} disabled={disabled}>Copy event link</button>
      <span className="trace-copy-status" role="status">
        {feedback && (feedback.manualUrl ? 'Select and copy the URL.' : 'Link copied')}
      </span>
      {feedback?.manualUrl && (
        <input
          aria-label="Event link URL"
          value={feedback.manualUrl}
          readOnly
          onFocus={event => event.currentTarget.select()}
        />
      )}
    </div>
  );
}

const wide = { width: 200, height: 76, left: 108, across: 254, top: 50, down: 148, columns: 3 };
const compact = { width: 182, height: 74, left: 100, across: 208, top: 48, down: 108, columns: 2 };
/** Text sits a little lower in shapes that have a window bar or a lid. */
const textDrop = { actor: 8, storage: 8, node: -3 } as Partial<Record<TraceActor['kind'], number>>;

/** The same shapes as the lesson visuals, with the two participants of one event highlighted. */
function TraceMap({ trace, event, progress, size }: {
  trace: EventTrace;
  event: TraceEvent;
  progress: number;
  size: typeof wide;
}) {
  const actors = Object.entries(trace.actors).map(([id, actor], index) => {
    const column = size === wide ? Math.round((actor.x - 112) / 208) : index % 2;
    const row = size === wide ? (actor.y > 100 ? 1 : 0) : Math.floor(index / 2);
    return { ...actor, id, x: size.left + column * size.across, y: size.top + row * size.down };
  });
  const sender = actors.find(actor => actor.id === event.from)!;
  const receiver = actors.find(actor => actor.id === event.to)!;
  const dx = receiver.x - sender.x;
  const dy = receiver.y - sender.y;
  const inset = (gap: number) => Math.min((size.width / 2 + gap) / Math.abs(dx), (size.height / 2 + gap) / Math.abs(dy));
  const [x1, y1] = [sender.x + dx * inset(8), sender.y + dy * inset(8)];
  const [x2, y2] = [receiver.x - dx * inset(10), receiver.y - dy * inset(10)];
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  const width = size.left * 2 + size.across * (size.columns - 1);
  const height = Math.max(...actors.map(actor => actor.y)) + size.top;

  return (
    <svg className={`trace-map trace-map--${size === wide ? 'wide' : 'compact'}`} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <line className="trace-connection" x1={x1} y1={y1} x2={x2} y2={y2} />
      <path className="trace-arrowhead" d="M-15 -9L1 0L-15 9z" transform={`translate(${x2} ${y2}) rotate(${angle})`} />
      {actors.map(actor => {
        const active = actor.id === event.from || actor.id === event.to;
        const round = actor.kind === 'pod' || actor.kind === 'service';
        const drop = textDrop[actor.kind] ?? 0;
        return (
          <g key={actor.id} className="trace-node" data-kind={actor.kind} data-active={active} transform={`translate(${actor.x - size.width / 2} ${actor.y - size.height / 2})`}>
            {active && <rect className="picture-ring" x={-6} y={-6} width={size.width + 12} height={size.height + 12} rx={round ? size.height / 2 + 6 : 20} />}
            <Shape kind={actor.kind} width={size.width} height={size.height} />
            <text className="picture-label" x={size.width / 2} y={size.height / 2 - 2 + drop} textAnchor="middle">{actor.label}</text>
            <text className="picture-detail" x={size.width / 2} y={size.height / 2 + 16 + drop} textAnchor="middle">{actor.area}</text>
          </g>
        );
      })}
      {progress > 0 && progress < 1 && (
        <circle className="trace-pulse" cx={x1 + (x2 - x1) * progress} cy={y1 + (y2 - y1) * progress} r="9" />
      )}
    </svg>
  );
}

function TraceDiagram({ trace, event, progress }: { trace: EventTrace; event: TraceEvent; progress: number }) {
  return (
    <div className="trace-diagram">
      <TraceMap trace={trace} event={event} progress={progress} size={wide} />
      <TraceMap trace={trace} event={event} progress={progress} size={compact} />
      <p className="trace-direction">
        <span><small>From</small> <strong>{trace.actors[event.from].label}</strong></span>
        <span aria-hidden="true">→</span>
        <span><small>To</small> <strong>{trace.actors[event.to].label}</strong></span>
      </p>
    </div>
  );
}

export default function TraceExplorer({ sceneId, trace }: { sceneId: string; trace: EventTrace }) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const [selection, setSelection] = useState({ start: 0, revision: 0 });
  const [view, setView] = useState<'diagram' | 'sequence'>('diagram');
  const traceId = 'trace-' + sceneId;
  const duration = trace.events.length * eventLength;
  const playback: Playback = {
    duration,
    actions: [{ label: 'Play trace', until: duration }],
    moments: trace.events.map((event, index) => ({ at: index * eventLength, title: event.title, detail: event.detail })),
    model: trace.model,
  };

  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(window.location.search);
      const index = params.get('scene') === sceneId
        ? trace.events.findIndex(event => event.id === params.get('event'))
        : -1;
      if (index >= 0 && disclosure.current) disclosure.current.open = true;
      setSelection(previous => ({ start: Math.max(index, 0) * eventLength, revision: previous.revision + 1 }));
    }

    if (window.location.search) restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [sceneId, trace]);

  function choose(index: number, seek: (position: number) => void) {
    const href = eventLink(sceneId, trace.events[index].id);
    if (new URL(href, window.location.href).href !== window.location.href) {
      window.history.pushState(null, '', href);
    }
    seek(index * eventLength);
  }

  function follow(event: MouseEvent<HTMLAnchorElement>, index: number, seek: (position: number) => void) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    choose(index, seek);
  }

  return (
    <details className="trace-explorer" id={traceId} ref={disclosure}>
      <summary>{trace.label}</summary>
      <div className="trace-body">
        <p className="trace-scope">{trace.scope}</p>
        <Demonstration key={selection.revision} pilot={playback} id={traceId} initialPosition={selection.start} inlineSteps>
          {(time, seek, hydrated) => {
            const index = Math.min(Math.floor(time / eventLength), trace.events.length - 1);
            const event = trace.events[index];
            const progress = (time - index * eventLength) / eventLength;
            return (
              <>
                <div className="trace-toolbar">
                  <div className="trace-views" role="group" aria-label="Trace view">
                    <button type="button" aria-pressed={view === 'diagram'} onClick={() => setView('diagram')} disabled={!hydrated}>Diagram</button>
                    <button type="button" aria-pressed={view === 'sequence'} onClick={() => setView('sequence')} disabled={!hydrated}>Sequence</button>
                  </div>
                  <div className="trace-paging" role="group" aria-label="Event navigation">
                    <button type="button" disabled={!hydrated || index === 0} onClick={() => choose(index - 1, seek)} aria-label="Previous event">←</button>
                    <span>Step {index + 1} of {trace.events.length}</span>
                    <button type="button" disabled={!hydrated || index === trace.events.length - 1} onClick={() => choose(index + 1, seek)} aria-label="Next event">→</button>
                  </div>
                </div>
                {view === 'diagram' ? <TraceDiagram trace={trace} event={event} progress={progress} /> : (
                  <ol className="trace-sequence" aria-label="Events in order">
                    {trace.events.map((item, position) => (
                      <li key={item.id}>
                        <a href={eventLink(sceneId, item.id)} aria-current={position === index ? 'step' : undefined} onClick={click => follow(click, position, seek)}>
                          <strong>{item.title}</strong>
                          <span>{trace.actors[item.from].label} → {trace.actors[item.to].label}</span>
                        </a>
                      </li>
                    ))}
                  </ol>
                )}
                <section className="trace-evidence" aria-label="Event evidence">
                  <div className="trace-evidence-heading">
                    <h4>{event.title}</h4>
                    <CopyEventLink href={eventLink(sceneId, event.id)} disabled={!hydrated} />
                  </div>
                  <p>{event.detail}</p>
                  <div className="trace-change">
                    <strong>{event.field}</strong>
                    <dl>
                      <div><dt>Before</dt><dd>{event.before}</dd></div>
                      <div><dt>After</dt><dd>{event.after}</dd></div>
                    </dl>
                  </div>
                </section>
              </>
            );
          }}
        </Demonstration>
        <div className="trace-lab">
          <strong>{trace.lab.question}</strong>
          <details><summary>Reveal prediction answer</summary><p>{trace.lab.answer}</p></details>
          <p>{trace.lab.check}</p>
          <a href={trace.lab.href}>{trace.lab.label} <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </details>
  );
}
