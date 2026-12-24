import { useEffect, useMemo, useRef, useState } from 'react';
import { puzzles, type Move } from '../data/puzzles';
import { traffic, type Cluster, type Pod } from '../lib/puzzles/cluster';
import { play, type Outcome, type Result } from '../lib/puzzles/play';
import { solvedPuzzles } from '../lib/saved-set';

/** ReplicaSet hashes make long names. The commands show them in full, and the drawing leaves them out. */
const short = (text: string) => text.replace(/-[0-9a-f]{9}(?=-)/g, '');

const headlines: Record<Outcome, string> = {
  solved: 'Fixed, and it lasts',
  undone: 'It worked, until a Pod went away',
  'rule broken': 'It runs, but it broke the rule',
  'still broken': 'Still broken',
  refused: 'The API server said no',
};
const requests: Record<ReturnType<typeof traffic>, string> = {
  works: 'Requests are getting through',
  'no backends': 'Requests fail: the Service has no Pods to send them to',
  'wrong port': 'Requests fail: nothing answers on the port clients call',
  refused: 'Requests fail: connection refused by the Pods',
};

function PodShape({ pod, cluster }: { pod: Pod; cluster: Cluster }) {
  const release = cluster.replicaSets.find(set => set.name === pod.owner)?.revision;
  const releases = cluster.replicaSets.filter(set => cluster.pods.some(item => item.owner === set.name)).length;
  const state = pod.ready ? 'Ready' : pod.status === 'Running' ? 'Not ready' : pod.status === 'ImagePullBackOff' ? 'No image' : pod.status === 'CrashLoopBackOff' ? 'Crashing' : pod.status;
  return (
    <li className="puzzle-pod" data-state={pod.ready ? 'ready' : pod.status === 'Starting' ? 'starting' : 'trouble'} data-traffic={cluster.endpoints.includes(pod.name) || undefined}>
      <strong>{short(pod.name)}</strong>
      <span>{state}</span>
      {releases > 1 && release && <span>Release {release}</span>}
      {!pod.owner && <span>No owner</span>}
    </li>
  );
}

function Board({ cluster }: { cluster: Cluster }) {
  const { service, deployment, nodes } = cluster;
  const state = traffic(cluster);
  const waiting = cluster.pods.filter(pod => !pod.node);
  return (
    <div className="puzzle-cluster">
      <p className="puzzle-client" data-works={state === 'works'}><span aria-hidden="true">{state === 'works' ? '✓' : '✕'}</span>{requests[state]}</p>
      <p className="puzzle-service"><strong>Service {service.name}</strong><span>Looks for app={service.selector}</span><span>Port {service.port} to {service.targetPort}</span></p>
      <div className="puzzle-nodes">
        {nodes.map(node => (
          <section key={node.name} className="puzzle-node" data-closed={node.cordoned || undefined} data-traffic={cluster.pods.some(pod => pod.node === node.name && cluster.endpoints.includes(pod.name)) || undefined} aria-label={`Node ${node.name}`}>
            <ul>{cluster.pods.filter(pod => pod.node === node.name).map(pod => <PodShape key={pod.name} pod={pod} cluster={cluster} />)}</ul>
            <p><strong>{node.name}</strong>{node.taint && <span>Reserved for {node.pool}</span>}{node.cordoned && <span>Closed to new Pods</span>}</p>
          </section>
        ))}
      </div>
      {waiting.length > 0 && <div className="puzzle-waiting"><p>Waiting for a node</p><ul>{waiting.map(pod => <PodShape key={pod.name} pod={pod} cluster={cluster} />)}</ul></div>}
      <p className="puzzle-wanted"><strong>Deployment {deployment.name}</strong> wants {deployment.replicas}. {cluster.budget && `Its budget needs ${cluster.budget.minAvailable} ready.`}</p>
    </div>
  );
}

export default function Puzzle({ id, lesson, lab, next }: { id: string; lesson: { href: string; title: string }; lab?: { href: string; title: string }; next?: { href: string; title: string } }) {
  const puzzle = puzzles.find(item => item.id === id)!;
  const start = useMemo(puzzle.start, [puzzle]);
  const [move, setMove] = useState<Move>();
  const [result, setResult] = useState<Result>();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState<number>();
  const [hydrated, setHydrated] = useState(false);
  const [copied, setCopied] = useState('');
  const verdict = useRef<HTMLHeadingElement>(null);
  const choices = useRef<HTMLHeadingElement>(null);

  const last = result ? result.steps.length - 1 : 0;
  const finished = Boolean(result) && at === last;
  const cluster = result ? result.steps[at].cluster : start;

  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    if (!playing || at >= last) return;
    const timer = window.setTimeout(() => setAt(value => value + 1), 1700);
    return () => clearTimeout(timer);
  }, [playing, at, last]);
  useEffect(() => {
    if (!finished) return;
    setPlaying(false);
    if (result?.outcome === 'solved') solvedPuzzles.mark(id, true);
    verdict.current?.focus({ preventScroll: true });
  }, [finished]);

  function choose(chosen: Move) {
    const played = play(puzzle, chosen, start);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMove(chosen);
    setResult(played);
    setAt(still ? played.steps.length - 1 : 0);
    setPlaying(!still);
  }
  function undo() {
    setResult(undefined);
    setMove(undefined);
    setAt(0);
    setTimeout(() => choices.current?.focus(), 0);
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`Can you fix this Kubernetes cluster? “${puzzle.title}”\n${location.origin}/puzzles/${id}/`);
      setCopied('Copied');
    } catch {
      setCopied('Copy the address from your browser instead');
    }
  }
  const text = (value: string | ((cluster: Cluster) => string), from = cluster) => typeof value === 'string' ? value : value(from);

  const story = result && (
    <ol className="puzzle-story">
      {result.steps.slice(0, at + 1).map((step, index) => <li key={index} data-by={step.by}><strong>{step.by}</strong><span>{short(step.text)}</span></li>)}
    </ol>
  );
  const look = (
    <section className="puzzle-look" aria-labelledby="puzzle-look">
      <h2 id="puzzle-look">Look around</h2>
      <div className="puzzle-tabs">
        {puzzle.evidence.map((item, index) => <button type="button" key={item.label} disabled={!hydrated} aria-pressed={open === index} onClick={() => setOpen(open === index ? undefined : index)}>{item.label}</button>)}
      </div>
      {open !== undefined && (
        <pre className="puzzle-output" tabIndex={0} role="region" aria-label={puzzle.evidence[open].label}><code><b>$ {text(puzzle.evidence[open].command)}</b>{'\n'}{puzzle.evidence[open].show(cluster)}</code></pre>
      )}
    </section>
  );

  return (
    <div className="puzzle" data-ui>
      <section className="puzzle-board" aria-label="The cluster right now">
        <Board cluster={cluster} />
        <p className="puzzle-now" role="status">
          {result ? <><strong>{result.steps[at].by}</strong> {short(result.steps[at].text)}</> : 'Nothing is changing. Look around, then make one change.'}
        </p>
        {result && !finished && (
          <div className="puzzle-controls">
            <button type="button" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
            <button type="button" onClick={() => { setPlaying(false); setAt(at + 1); }}>Next step</button>
            <button type="button" onClick={() => setAt(last)}>Skip to the end</button>
          </div>
        )}
      </section>

      <div className="puzzle-side">
        {!result && look}
        {result ? (
          <section aria-labelledby="puzzle-story">
            {finished ? (
              <div className="puzzle-verdict" data-solved={result.outcome === 'solved'}>
                <h2 id="puzzle-story" ref={verdict} tabIndex={-1}>{headlines[result.outcome]}</h2>
                <p>{move!.why}</p>
                {result.outcome === 'solved' ? <>
                  <div className="puzzle-actions">
                    {next && <a className="button primary" href={next.href}>Next: {next.title}</a>}
                    <button type="button" onClick={copyLink}>Share this puzzle</button>
                    <button type="button" onClick={undo}>Play it again</button>
                  </div>
                  <p role="status">{copied}</p>
                  <p>Learn why: <a href={lesson.href}>{lesson.title}</a>{lab && <>. Do it for real: <a href={lab.href}>{lab.title}</a></>}</p>
                </> : <>
                  <div className="puzzle-actions"><button type="button" className="button primary" onClick={undo}>Undo and try again</button></div>
                  <p>Stuck? Read <a href={lesson.href}>{lesson.title}</a>.</p>
                </>}
              </div>
            ) : <h2 id="puzzle-story">What the cluster does</h2>}
            {finished ? <details className="puzzle-steps"><summary>See what happened, step by step</summary>{story}</details> : story}
          </section>
        ) : (
          <section aria-labelledby="puzzle-moves">
            <h2 id="puzzle-moves" ref={choices} tabIndex={-1}>Make one change</h2>
            <ul className="puzzle-moves">
              {puzzle.moves.map(item => (
                <li key={item.id}><button type="button" disabled={!hydrated} onClick={() => choose(item)}><strong>{item.label}</strong><code>{text(item.command, start)}</code></button></li>
              ))}
            </ul>
          </section>
        )}
        {finished && look}
      </div>
    </div>
  );
}
