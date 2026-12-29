import { useState } from 'react';

export type ExerciseKind = 'hpa' | 'quorum';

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

export default function CurriculumExercise({ kind }: { kind: ExerciseKind }) {
  return kind === 'hpa' ? <HpaExample /> : <QuorumExample />;
}
