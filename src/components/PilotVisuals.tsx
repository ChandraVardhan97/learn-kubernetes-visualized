import type { CSSProperties, ReactNode } from 'react';
import { endpointState, registrationState, scaleState, timing, travel } from '../lib/pilot-scenes';

function Transit({ label, position, vertical = false, reverse = false }: {
  label: string;
  position: number | null;
  vertical?: boolean;
  reverse?: boolean;
}) {
  return (
    <div className={'pilot-link' + (vertical ? ' pilot-link--down' : '')} data-traveling={position !== null || undefined} data-reply={reverse || undefined}>
      <span className="pilot-link-label">{label}</span>
      <span className="pilot-link-line" aria-hidden="true">
        <span className="pilot-link-arrow" />
        {position !== null && (
          <span className="pilot-token" data-reply={reverse || undefined} style={{ '--travel': reverse ? 1 - position : position } as CSSProperties} />
        )}
      </span>
    </div>
  );
}

function Box({ kind, name, children, tone }: { kind: string; name: string; children: ReactNode; tone?: 'blue' | 'ready' }) {
  return (
    <div className="pilot-object" data-tone={tone}>
      <span className="pilot-kind">{kind}</span>
      <strong>{name}</strong>
      <span className="pilot-object-detail">{children}</span>
    </div>
  );
}

function Pod({ name, status }: { name: string; status: 'Ready' | 'Starting' | 'Not there yet' }) {
  return (
    <li className="pilot-pod" data-state={status}>
      <span className="pilot-pod-mark" aria-hidden="true"><i /><i /><i /></span>
      <span><strong>{name}</strong><span className="pilot-pod-state">{status}</span></span>
    </li>
  );
}

export function ScaleVisual({ time }: { time: number }) {
  const { desired, target, created, ready } = scaleState(time);
  const t = timing.scale;
  return (
    <div className="pilot-scale">
      <dl className="pilot-counts" aria-label="Replica counts">
        <div><dt>Wanted</dt><dd>{desired}</dd></div>
        <div><dt>Pods created</dt><dd>{created}</dd></div>
        <div><dt>Ready</dt><dd>{ready}</dd></div>
      </dl>
      <div className="pilot-route pilot-scale-route">
        <Box kind="Deployment" name="replicas-demo" tone={desired === 3 ? 'blue' : undefined}>Wanted <b>{desired}</b></Box>
        <Transit label={desired === 3 ? 'Make it 3' : 'Passes the number on'} position={travel(time, t.request, t.target)} />
        <Box kind="ReplicaSet" name="web replicas" tone={target > created ? 'blue' : undefined}>Wanted <b>{target}</b></Box>
      </div>
      <div className="pilot-scale-ownership">
        <Transit label={target === 3 ? 'Create Pod C' : 'Looks after them'} position={travel(time, t.creating, t.created)} vertical />
      </div>
      <div className="pilot-pod-group">
        <span>Pods of this ReplicaSet</span>
        <ul className="pilot-pods" aria-label="Pods of this ReplicaSet">
          <Pod name="Pod A" status="Ready" />
          <Pod name="Pod B" status="Ready" />
          <Pod name="Pod C" status={ready === 3 ? 'Ready' : created === 3 ? 'Starting' : 'Not there yet'} />
        </ul>
      </div>
    </div>
  );
}

export function ServiceVisual({ time }: { time: number }) {
  const stage = endpointState(time);
  const t = timing.service;
  const reverse = stage === 'replying';
  const first = reverse ? travel(time, 5440, t.complete) : travel(time, t.connect, t.forward);
  const second = reverse ? travel(time, t.reply, 5440) : travel(time, t.forward, t.received);
  return (
    <div className="pilot-service">
      <div className="pilot-route pilot-service-route">
        <Box kind="Client Pod" name="service-client" tone={stage === 'complete' ? 'ready' : undefined}>
          {stage === 'complete' ? 'Has its page' : 'Wants the page /'}
        </Box>
        <Transit label={reverse ? 'HTTP 200' : 'Calls'} position={first} reverse={reverse} />
        <Box kind="Service address" name="10.96.0.42:8080" tone="blue">Rules on the node</Box>
        <Transit label={reverse ? 'HTTP 200' : 'On to port 80'} position={second} reverse={reverse} />
        <Box kind="Web Pod" name="10.244.1.7:80" tone="ready">
          {stage === 'received' ? 'Handling GET /' : reverse || stage === 'complete' ? 'nginx replied' : 'nginx · Ready'}
        </Box>
      </div>
      <div className="pilot-endpoints">
        <header><strong>EndpointSlice</strong><span>The Pods behind the Service</span></header>
        <ul aria-label="EndpointSlice addresses">
          <li><code>10.244.1.7:80</code><span data-status="ready">Ready, gets requests</span></li>
          <li><code>10.244.2.9:80</code><span>Not ready, left out</span></li>
        </ul>
      </div>
    </div>
  );
}

export function RegistrationVisual({ time }: { time: number }) {
  const { registered, stored, running, children } = registrationState(time);
  const t = timing.crd;
  const incoming = travel(time, 400, t.registered) ?? travel(time, t.registrationEnd + 400, t.stored);
  const reading = travel(time, t.running, t.configMap);
  return (
    <div className="pilot-registration">
      <div className="pilot-register-api">
        <header><strong>API server</strong><span>labs.kv.example/v1alpha1</span></header>
        <div className="pilot-ledger-row" data-present={registered}>
          <span>New kind</span><strong>{registered ? 'WebApp' : 'None'}</strong>
        </div>
        <div className="pilot-ledger-row" data-present={stored}>
          <span>Saved object</span><strong>{stored ? 'WebApp/m16' : 'None'}</strong>
        </div>
        <div className="pilot-ledger-spec" data-present={stored}>{stored ? 'spec.replicas: 1' : 'Nobody has written one'}</div>
        {incoming !== null && (
          <span className="pilot-ledger-write" style={{ '--travel': incoming } as CSSProperties } aria-hidden="true">
            {registered ? 'WebApp YAML' : 'CRD'}
          </span>
        )}
      </div>
      <Transit label={running ? 'Reads the WebApp' : 'Will read the WebApp'} position={reading} />
      <div className="pilot-register-children">
        <header><strong>Operator</strong><span data-status={running ? 'ready' : undefined}>{running ? 'Running' : 'Stopped'}</span></header>
        <div className="pilot-resource-count"><span>Made by the operator</span><b>{children}</b></div>
        <ul aria-label={'Made by the operator: ' + children}>
          {['ConfigMap', 'Deployment'].map((kind, index) => (
            <li key={kind} data-present={children > index}><strong>{kind}</strong><span>{children > index ? 'm16' : '—'}</span></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
