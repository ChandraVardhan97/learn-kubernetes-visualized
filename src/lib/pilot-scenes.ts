export const timing = {
  scale: { request: 1100, desired: 550, target: 2450, creating: 2900, created: 4200, ready: 5850, end: 6900 },
  service: { connect: 450, forward: 1950, received: 3550, reply: 4200, complete: 6580, end: 7550 },
  crd: {
    registered: 2150, registrationEnd: 3000,
    stored: 4750, storeEnd: 5600,
    running: 6100, configMap: 7540, deployment: 8310, end: 9300,
  },
} as const;

export function scaleState(time: number) {
  const { desired, target, created, ready } = timing.scale;
  return {
    desired: time >= desired ? 3 : 2,
    target: time >= target ? 3 : 2,
    created: time >= created ? 3 : 2,
    ready: time >= ready ? 3 : 2,
  };
}

export function endpointState(time: number) {
  const { connect, forward, received, reply, complete } = timing.service;
  if (time >= complete) return 'complete';
  if (time >= reply) return 'replying';
  if (time >= received) return 'received';
  if (time >= forward) return 'forwarding';
  if (time >= connect) return 'connecting';
  return 'idle';
}

export function registrationState(time: number) {
  const { registered, stored, running, configMap, deployment } = timing.crd;
  return {
    registered: time >= registered,
    stored: time >= stored,
    running: time >= running,
    children: time >= deployment ? 2 : time >= configMap ? 1 : 0,
  };
}

export function travel(time: number, start: number, end: number) {
  return time > start && time < end ? (time - start) / (end - start) : null;
}

export type Moment = { at: number; title: string; detail: string };
type Action = { label: string; until: number };

export type Playback = {
  duration: number;
  moments: Moment[];
  actions: Action[];
  model: string;
};

export type Pilot = Playback & { kind: 'scale' | 'service' | 'crd'; title: string; intro: string };

const { scale, service, crd } = timing;

const pilots = {
  'm05-l01-scale': {
    kind: 'scale',
    title: 'What creates the third Pod?',
    intro: 'Two Pods are running. Ask for a third one, and see who tells whom.',
    duration: scale.end,
    actions: [{ label: 'Scale from 2 to 3', until: scale.end }],
    moments: [
      { at: 0, title: 'Two ready Pods', detail: 'You asked for two, and two are there. Nobody has anything to do.' },
      { at: scale.desired, title: 'You ask for 3', detail: 'The new number is in the Deployment. It passes the number on to its ReplicaSet.' },
      { at: scale.target, title: 'The ReplicaSet counts', detail: 'It should have three, and it sees two. So it makes one more.' },
      { at: scale.created, title: 'The third Pod is starting', detail: 'The Pod exists, but it is not ready. It still needs a node, and its container has to start.' },
      { at: scale.ready, title: 'All three Pods are ready', detail: 'The new Pod is ready too. The first two never stopped.' },
    ],
    model: 'Choosing a node and starting the container are not shown one by one. Real clusters need more or less time.',
  },
  'm06-l01-dataplane': {
    kind: 'service',
    title: 'Where does a request to a Service go?',
    intro: 'Send a request to the Service at port 8080, and see how it arrives at nginx at port 80. Below you see the list of Pods behind the Service.',
    duration: service.end,
    actions: [{ label: 'Send a request', until: service.end }],
    moments: [
      { at: 0, title: 'One Pod is ready', detail: 'The client knows the address of the Service. The node knows which Pod is ready behind it.' },
      { at: service.connect, title: 'The client calls the Service', detail: 'It calls 10.96.0.42:8080. The node looks into its rules and chooses a Pod that is ready.' },
      { at: service.forward, title: 'The node passes it on', detail: 'The call goes to 10.244.1.7, port 80. The client asks for the page /.' },
      { at: service.received, title: 'nginx receives GET /', detail: 'The Pod reads the request and looks for the page.' },
      { at: service.reply, title: 'The answer goes back', detail: 'nginx says 200, which means OK. The answer takes the same way back.' },
      { at: service.complete, title: 'The client has its page', detail: 'It only knew the address of the Service. It never had to know the Pod.' },
    ],
    model: 'Two Pods, and one of them is not ready. The lookup of the name and the small steps of a TCP connection are not shown.',
  },
  'm16-l01-crd-registration': {
    kind: 'crd',
    title: 'When does a new kind do something?',
    intro: 'First teach the cluster the word WebApp. Then write one down. Then start the operator. See what each step adds.',
    duration: crd.end,
    actions: [
      { label: 'Teach the word WebApp', until: crd.registrationEnd },
      { label: 'Create a WebApp', until: crd.storeEnd },
      { label: 'Start the operator', until: crd.end },
    ],
    moments: [
      { at: 0, title: 'Nobody knows WebApp', detail: 'If you send a WebApp now, the API server refuses it. It does not know this word.' },
      { at: crd.registered, title: 'The API server knows the word', detail: 'The CRD is there. From now on you can write WebApps, and the API server checks if the form is filled in correctly.' },
      { at: crd.stored, title: 'The WebApp is saved', detail: 'It is a form in a folder, and nothing more. No Pod has started.' },
      { at: crd.running, title: 'The operator reads the form', detail: 'Now somebody is there who knows what to do with a WebApp.' },
      { at: crd.configMap, title: 'The operator writes the page', detail: 'It takes the message from the WebApp and puts it into a ConfigMap.' },
      { at: crd.deployment, title: 'The operator creates the Deployment', detail: 'The Deployment starts one Pod with this page. From here on, it is ordinary Kubernetes.' },
    ],
    model: 'The operator is the small Python program from the lab. The start of the Pod is not shown.',
  },
} satisfies Record<string, Pilot>;

export function getPilot(id: string): Pilot | undefined {
  return (pilots as Readonly<Record<string, Pilot>>)[id];
}

export function momentAt(pilot: Playback, time: number): Moment {
  return pilot.moments.findLast(moment => time >= moment.at) ?? pilot.moments[0];
}
