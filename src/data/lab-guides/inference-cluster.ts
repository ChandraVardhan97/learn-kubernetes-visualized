import {
  blocked, component, diagnose, finish, linked, object, picture, pod, service, setup, solve, terminal, works,
  type LabGuides,
} from './format';

const claim = (state: 'waiting' | 'compared' | 'met') => picture([
  pod('pod', 'm21-model', state === 'met' ? 'Running' : 'Pending', state === 'met' ? 'ready' : 'warning'),
  object('claim', 'ResourceClaim', state === 'waiting' ? 'One GPU, please' : state === 'compared' ? 'At least 160Gi' : 'At least 40Gi', state === 'compared' ? 'warning' : state === 'met' ? 'ready' : 'idle'),
  object('one', 'kv-lab-worker', state === 'waiting' ? 'Two GPUs' : 'Two GPUs, 80Gi each', state === 'met' ? 'ready' : 'idle'),
  object('two', 'kv-lab-worker2', state === 'waiting' ? 'Two GPUs' : 'Two GPUs, 80Gi each'),
], linked('pod', 'claim'), (state === 'met' ? works : state === 'compared' ? blocked : linked)('claim', 'one'), (state === 'compared' ? blocked : linked)('claim', 'two'));

const queues = (state: 'quiet' | 'service' | 'pick') => picture([
  terminal('client', 'm21-client', 'Six short questions'),
  state === 'pick' ? component('service', 'You, as the picker', 'Reads the queues', 'active') : service('service', 'Service m21-models', 'Picks any server'),
  pod('busy', 'm21-models-0', state === 'quiet' ? 'Nothing to do' : 'Writing long stories', state === 'quiet' ? 'ready' : 'warning'),
  pod('free', 'm21-models-1', 'Nothing to do', 'ready'),
], works('client', 'service'), (state === 'pick' ? blocked : works)('service', 'busy', state === 'service' ? 'some wait here' : undefined), works('service', 'free'));

const slowStart = (state: 'killed' | 'patient' | 'shelf') => picture([
  component('kubelet', 'kubelet', state === 'killed' ? 'Gives up after 25 s' : 'Waits up to 10 minutes', state === 'killed' ? 'warning' : 'ready'),
  pod('server', 'm43-model', state === 'killed' ? 'Stopped at 214 MB' : state === 'patient' ? 'Ready after 45 s' : 'Ready after 6 s', state === 'killed' ? 'failed' : 'ready'),
  object('internet', 'Hugging Face', '386 MB'),
  ...(state === 'shelf' ? [object('volume', 'Volume m43-models', 'Keeps the weights', 'ready')] : []),
], (state === 'killed' ? blocked : works)('kubelet', 'server'), ...(state === 'shelf' ? [linked('internet', 'volume'), works('volume', 'server')] : [works('internet', 'server')]));

const groups = (state: 'halves' | 'queue' | 'silent' | 'healed') => picture([
  state === 'halves' ? component('door', 'Scheduler', 'Takes Pod by Pod', 'warning') : component('door', 'Kueue', 'Quota: 4 GPUs', 'active'),
  pod('zero', 'Group 0', state === 'silent' ? 'Ready, no answer' : 'Serves', state === 'silent' ? 'failed' : 'ready'),
  pod('one', state === 'halves' ? 'Groups 1 and 2' : 'The other group', state === 'halves' ? 'Half started' : 'Serves', state === 'halves' ? 'failed' : 'ready'),
  ...(state === 'halves' || state === 'queue' ? [pod('rest', state === 'halves' ? 'Group 3' : 'Two more groups', 'Waits, no GPU')] : []),
], works('door', 'zero'), (state === 'halves' ? blocked : works)('door', 'one'), ...(state === 'halves' || state === 'queue' ? [linked('door', 'rest')] : []));

export const inferenceClusterGuides: LabGuides = {
  'm21-gpu': {
    icon: 'node',
    summary: 'Four GPUs are free, and a Pod still cannot get one.',
    intro: 'A model needs a GPU. The cluster has four, and none is in use. Still the Pod waits. Find out what the claim asks for that no device has.',
    steps: [
      { id: 'start', name: 'Start', title: 'Create the GPUs and the Pod', steps: setup, look: 'pod/m21-model condition met', picture: claim('waiting'), caption: 'One Pod, one claim, and four GPUs that nobody uses.', note: 'The driver only pretends to have GPUs. It behaves like a real one towards Kubernetes.' },
      { id: 'pod', name: 'Pod', title: 'Ask why it waits', steps: diagnose(0), look: 'cannot allocate all claims', picture: claim('waiting'), caption: 'The nodes are fine. The scheduler cannot find a device for the claim.' },
      { id: 'devices', name: 'Devices', title: 'Compare the claim with the devices', steps: diagnose(1), look: '160Gi in the claim, 80Gi on every GPU', picture: claim('compared'), caption: 'The claim wants 160Gi of memory on one GPU. The biggest one here has 80Gi.' },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'pod/m21-model replaced',
        picture: claim('compared'), caption: 'The model needs 40Gi. What would you change, and what has to be created again?',
        answer: { hint: 'Try it yourself first. Correct gpu.yaml. A template cannot be edited in place.', picture: claim('met'), caption: 'Now every GPU passes the check, and the scheduler can pick one.' },
      },
      { id: 'verify', name: 'Verify', title: 'Check which GPU it got', steps: finish, look: 'allocated,reserved, then GPU_DEVICE_0=gpu-0 or gpu-1', picture: claim('met'), caption: 'The claim names the device. The container sees that one and no other.' },
    ],
  },
  'm21-models': {
    icon: 'loop',
    summary: 'Compare a Service with a choice by queue length, using two pretend model servers.',
    intro: 'Two model servers sit behind one Service. When one of them has a long answer to write, short questions can get stuck behind it. Measure it, then do better.',
    steps: [
      { id: 'start', name: 'Start', title: 'Start the model servers', steps: setup, look: 'pod/m21-client condition met', picture: queues('quiet'), caption: 'Two copies of the same model behind one Service.' },
      { id: 'quiet', name: 'Quiet', title: 'Ask while it is quiet', steps: diagnose(0), look: 'every question answered within about 3 seconds', picture: queues('quiet'), caption: 'Nobody waits long. The Service is good enough here.' },
      { id: 'busy', name: 'Busy', title: 'Ask while one server is busy', steps: diagnose(1), look: 'some questions answered after 20 seconds or more', picture: queues('service'), caption: 'The Service does not know about the queue, so some questions go to the busy server.', note: 'The Service picks at random. If all six were lucky, run the step again.' },
      { id: 'pick', name: 'Pick', title: 'Look before you choose', steps: solve(), look: 'Shortest queue: m21-models-1', picture: queues('pick'), caption: 'Reading two numbers first is enough to avoid the queue. An endpoint picker does this for every request.' },
      { id: 'verify', name: 'Verify', title: 'Check once more', steps: finish, look: 'six answers within a few seconds', picture: queues('pick'), caption: 'The same servers and the same questions, without the wait.' },
    ],
  },
  m43: {
    icon: 'loop',
    summary: 'A healthy model server is stopped again and again. Repair it, and then make its start seven times as fast.',
    intro: 'Nothing is wrong with the model, the image or the machine. Still, the server has never answered. Somebody loses patience, and you will find out who.',
    steps: [
      { id: 'start', name: 'Start', title: 'Start a server that never gets ready', steps: setup, look: '0/1 and at least 1 restart', picture: slowStart('killed'), caption: 'The Pod runs, and it is never ready. The number of restarts grows.', note: 'This takes about a minute. The first time, the image has to be downloaded too.' },
      { id: 'events', name: 'Events', title: 'Who stops it?', steps: diagnose(0), look: 'failed liveness probe, will be restarted', picture: slowStart('killed'), caption: 'The kubelet asks whether the server is alive, gets no answer, and starts it again.' },
      { id: 'words', name: 'Words', title: 'What was it doing?', steps: diagnose(1), look: 'of 386 MB', picture: slowStart('killed'), caption: 'It was busy fetching its weights. Each restart throws away what it had, so it can never finish.' },
      {
        id: 'fix', name: 'Fix', title: 'Give it time', steps: solve(0), look: 'with 0 restarts',
        picture: slowStart('killed'), caption: 'What would you change, so that a slow start is allowed and a dead server is still found?',
        answer: { hint: 'Try it yourself first. There are three kinds of probes, and one of them is made for the start.', picture: slowStart('patient'), caption: 'The startup probe holds the liveness probe back until the server has answered once.' },
      },
      { id: 'again', name: 'Again', title: 'Lose the Pod', steps: solve(1), look: 'ready after', picture: slowStart('patient'), caption: 'The new Pod begins with an empty folder and fetches everything again. For a big model, this can be ten minutes.' },
      { id: 'shelf', name: 'Shelf', title: 'Fetch the weights once', steps: solve(2), look: 'job.batch/m43-fetch condition met', picture: slowStart('shelf'), caption: 'A Job fills a volume once. The server only reads from it.' },
      { id: 'verify', name: 'Verify', title: 'Lose the Pod once more', steps: finish, look: 'ready after a few seconds', picture: slowStart('shelf'), caption: 'The Pod is gone, and the weights are not. On our machine, 46 seconds became 6.' },
    ],
  },
  m45: {
    icon: 'node',
    summary: 'Four groups want four GPUs, and only one of them works. Then a repaired group stays silent.',
    intro: 'Each model server here is a group of two Pods. There is room for two groups, and still only one works. Put a queue in front. After that, take a part away from a group, and find out why new does not mean repaired.',
    steps: [
      { id: 'start', name: 'Start', title: 'Ask for four groups', steps: setup, look: 'It answers', picture: groups('halves'), caption: 'Eight Pods want a GPU each, and there are four.', note: 'The first time, this downloads LeaderWorkerSet. The GPUs do not exist. Kubernetes only counts them.' },
      { id: 'count', name: 'Count', title: 'Who works, and who waits?', steps: diagnose(0), look: '2 of them by groups that cannot start', picture: groups('halves'), caption: 'All GPUs are taken, and half of them do nothing. Two half groups wait for each other.' },
      { id: 'queue', name: 'Queue', title: 'Put a queue at the door', steps: solve(0), look: 'It answers', picture: groups('halves'), caption: 'The queue knows that there are four GPUs. So far, nobody stands in it.' },
      { id: 'again', name: 'Again', title: 'Send the groups through it', steps: solve(1), look: '0 of them by groups that cannot start', picture: groups('queue'), caption: 'The same groups and the same GPUs, and now two servers work. The others wait without holding anything.' },
      { id: 'kill', name: 'Lose one', title: 'Take a worker away', steps: solve(2), look: 'No answer', picture: groups('silent'), caption: 'Kubernetes brought the worker back, and every Pod is ready. The leader still waits for the old one.' },
      {
        id: 'fix', name: 'Fix', title: 'Repair it for good', steps: solve(3), look: 'from all 2 parts, twice',
        picture: groups('silent'), caption: 'Which setting decides what happens to the rest of a group when one part dies?',
        answer: { hint: 'Try it yourself first. Look at restartPolicy in group.yaml.', picture: groups('healed'), caption: 'The change starts both groups again, one after the other. That also repairs the silent one.' },
      },
      { id: 'verify', name: 'Verify', title: 'Take a worker away again', steps: finish, look: 'two different numbers, and two answers', picture: groups('healed'), caption: 'The leader was healthy, and it was replaced too. That is what makes the group work again.' },
    ],
  },
};
