import { useState } from 'react';
import { batching, fit } from '../lib/simulations';

export type ExerciseKind = 'hpa' | 'quorum' | 'batching' | 'fit';

function HpaExample() {
  const [usage, setUsage] = useState(75);
  const replicas = 4;
  const target = 50;
  const request = 200;
  const measured = request * usage / 100;
  const recommendation = Math.ceil(replicas * usage / target);
  return (
    <section className="curriculum-exercise" aria-label="HPA estimate">
      <label>
        How busy are the Pods?
        <input type="range" min="25" max="100" step="5" value={usage} onChange={event => setUsage(Number(event.currentTarget.value))} />
      </label>
      <dl>
        <div><dt>Copies now</dt><dd>{replicas}</dd></div>
        <div><dt>CPU use</dt><dd>{usage}%<small>{measured}m used ÷ {request}m requested</small></dd></div>
        <div><dt>Your target</dt><dd>{target}%</dd></div>
      </dl>
      <output className="curriculum-exercise-outcome">{replicas} × {usage}% ÷ {target}%, rounded up = <strong>{recommendation} copies</strong></output>
      <p>This is only the first step. After that, the HPA respects your minimum and maximum, ignores very small differences, and does not change too fast.</p>
    </section>
  );
}

export function HpaRequestComparison() {
  const [hasRequest, setHasRequest] = useState(false);
  const measured = 80;
  const request = 100;
  const replicas = 3;
  const target = 50;
  const utilization = measured / request * 100;
  const recommendation = Math.ceil(replicas * utilization / target);

  return (
    <section className="curriculum-exercise" aria-label="CPU request comparison">
      <label>
        <input type="checkbox" checked={hasRequest} onChange={event => setHasRequest(event.currentTarget.checked)} />
        <span>Set the CPU request to {request}m</span>
      </label>
      <dl>
        <div><dt>One Pod uses</dt><dd>{measured}m</dd></div>
        <div><dt>One Pod asks for</dt><dd>{hasRequest ? request + 'm' : 'Nothing'}</dd></div>
        <div><dt>CPU use</dt><dd>{hasRequest ? utilization + '%' : 'Unknown'}</dd></div>
      </dl>
      <output className="curriculum-exercise-outcome">
        {hasRequest ? (
          <>{replicas} × {utilization}% ÷ {target}%, rounded up = <strong>{recommendation} copies</strong></>
        ) : (
          <strong>The HPA cannot decide</strong>
        )}
      </output>
      <p>The percentage is what a Pod uses, divided by what it asks for. In this example there are {replicas} copies now, and the target is {target}%.</p>
    </section>
  );
}

function QuorumExample() {
  const [available, setAvailable] = useState(3);
  const voters = 3;
  const majority = Math.floor(voters / 2) + 1;
  return (
    <section className="curriculum-exercise" aria-label="etcd majority">
      <label>
        How many members are running?
        <input type="range" min="0" max={voters} value={available} onChange={event => setAvailable(Number(event.currentTarget.value))} />
      </label>
      <ul className="curriculum-voters" aria-label="All members of etcd">
        {Array.from({ length: voters }, (_, voter) => (
          <li key={voter} data-available={voter < available}>Member {voter + 1}<span>{voter < available ? 'Running' : 'Down'}</span></li>
        ))}
      </ul>
      <output className="curriculum-exercise-outcome"><strong>{available} of {voters} are running.</strong> {available >= majority ? 'That is more than half, so etcd can save.' : 'That is not more than half, so etcd saves nothing new.'}</output>
      <p>etcd always needs {majority}, because the cluster was built with {voters} members. A member that is down still counts.</p>
    </section>
  );
}

const answers = [2, 7, 3, 5, 2, 4, 3, 6];

function BatchingExample() {
  const [places, setPlaces] = useState(3);
  const [continuous, setContinuous] = useState(false);
  const { guests, steps, wait, used } = batching(answers, places, continuous);
  const longest = answers.reduce((sum, count) => sum + count, 0);
  const scale = places === 1 ? longest : 24;
  return (
    <section className="curriculum-exercise" aria-label="Batching simulator">
      <label>
        Places in the batch: {places}
        <input type="range" min="1" max="4" value={places} onChange={event => setPlaces(Number(event.currentTarget.value))} />
      </label>
      <label>
        <input type="checkbox" checked={continuous} onChange={event => setContinuous(event.currentTarget.checked)} />
        <span>A new guest may start as soon as a place is free</span>
      </label>
      <ol className="batching-lanes" aria-label="When each guest is served">
        {guests.map((guest, index) => (
          <li key={index}>
            <span>Guest {index + 1}</span>
            <span className="batching-lane" aria-hidden="true">
              <span style={{ marginInlineStart: guest.start / scale * 100 + '%', width: answers[index] / scale * 100 + '%' }}>{answers[index]}</span>
            </span>
             <span className="sr-only">waits {guest.start} steps, then writes {answers[index]} tokens</span>
          </li>
        ))}
      </ol>
      <dl>
        <div><dt>Everybody is done after</dt><dd>{steps} steps</dd></div>
        <div><dt>Average wait</dt><dd>{wait.toFixed(1)} steps</dd></div>
        <div><dt>Places in use</dt><dd>{Math.round(used * 100)}%</dd></div>
      </dl>
      <output className="curriculum-exercise-outcome">
        <strong>{continuous ? 'Continuous batching.' : 'Static batching.'}</strong>{' '}
        {places === 1
          ? 'With one place there is no batch, so both ways are the same.'
          : continuous
            ? 'A short answer makes room for the next guest at once.'
            : 'The next guests wait until the longest answer of the batch is done.'}
      </output>
    </section>
  );
}

const served = {
  medium: { name: 'Qwen3-8B', weights: 16.4, cachePerToken: 147_456 },
  experts: { name: 'Qwen3-30B-A3B', weights: 61.1, cachePerToken: 98_304 },
  large: { name: 'Qwen3-32B', weights: 65.5, cachePerToken: 262_144 },
};
const gpus = [
  { name: 'NVIDIA L4, 24 GB', memory: 24 },
  { name: 'NVIDIA H100, 80 GB', memory: 80 },
  { name: 'AMD MI300X, 192 GB', memory: 192 },
];

function FitExample() {
  const [chosen, setChosen] = useState<keyof typeof served>('medium');
  const [bits, setBits] = useState(16);
  const [gpu, setGpu] = useState(24);
  const [tokens, setTokens] = useState(4000);
  const model = served[chosen];
  const { weights, cache, fits, guests } = fit(model, bits, gpu, tokens);
  const share = (size: number) => Math.min(100, size / gpu * 100) + '%';
  return (
    <section className="curriculum-exercise fit-calculator" aria-label="Will it fit?">
      <div className="fit-choices">
        <label>Model
          <select value={chosen} onChange={event => setChosen(event.currentTarget.value as keyof typeof served)}>
            {Object.entries(served).map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
          </select>
        </label>
        <label>Weights
          <select value={bits} onChange={event => setBits(Number(event.currentTarget.value))}>
            {[16, 8, 4].map(count => <option key={count} value={count}>{count} bits</option>)}
          </select>
        </label>
        <label>GPU
          <select value={gpu} onChange={event => setGpu(Number(event.currentTarget.value))}>
            {gpus.map(entry => <option key={entry.memory} value={entry.memory}>{entry.name}</option>)}
          </select>
        </label>
      </div>
      <label>
        Tokens for each guest: {tokens.toLocaleString('en-US')}
        <input type="range" min="1000" max="32000" step="1000" value={tokens} onChange={event => setTokens(Number(event.currentTarget.value))} />
      </label>
      <div className="fit-bar" aria-hidden="true" data-full={!fits}>
        <span className="fit-weights" style={{ width: share(weights) }} />
        <span className="fit-cache" style={{ width: share(cache) }} />
      </div>
      <dl>
        <div><dt><i className="fit-weights" aria-hidden="true" />Weights</dt><dd>{weights.toFixed(1)} GB</dd></div>
        <div><dt><i className="fit-cache" aria-hidden="true" />Left for the KV cache</dt><dd>{cache.toFixed(1)} GB</dd></div>
        <div><dt>One guest needs</dt><dd>{(model.cachePerToken * tokens / 1e9).toFixed(2)} GB</dd></div>
      </dl>
      <output className="curriculum-exercise-outcome">
        <strong>{!fits ? 'The weights do not fit.' : guests === 0 ? 'The weights fit, but not one guest of this length.' : `Room for ${guests.toLocaleString('en-US')} ${guests === 1 ? 'guest' : 'guests'} at the same time.`}</strong>
      </output>
    </section>
  );
}

const exercises = { hpa: HpaExample, quorum: QuorumExample, batching: BatchingExample, fit: FitExample };

export default function CurriculumExercise({ kind }: { kind: ExerciseKind }) {
  const Exercise = exercises[kind];
  return <Exercise />;
}
