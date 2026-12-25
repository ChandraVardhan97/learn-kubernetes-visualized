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

export const furtherGuides: LabGuides = {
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
};
