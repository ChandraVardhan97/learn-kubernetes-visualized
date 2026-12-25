import {
  blocked, component, diagnose, finish, linked, machine, object, picture, pod, service, setup, solve, terminal, works,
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

const silentNode = (state: 'silent' | 'found' | 'back') => picture([
  component('control', 'Control plane', state === 'back' ? 'Hears from both' : 'Hears from one worker', state === 'back' ? 'ready' : 'warning'),
  machine('one', 'kv-lab-worker', 'Ready', 'ready'),
  machine('two', 'kv-lab-worker2', state === 'back' ? 'Ready' : 'NotReady', state === 'back' ? 'ready' : 'failed'),
  component('kubelet', 'kubelet', state === 'back' ? 'Running' : state === 'found' ? 'Cannot find a file' : 'No sign of life', state === 'back' ? 'ready' : 'failed'),
], linked('control', 'one'), (state === 'back' ? works : blocked)('control', 'two'), linked('two', 'kubelet'));

const readers = (state: 'unknown' | 'found' | 'removed') => picture([
  pod('web', 'm22-web', state === 'unknown' ? 'Reads it?' : 'Does not read it'),
  pod('backup', 'm22-backup', state === 'unknown' ? 'Reads it?' : 'Read it once', state === 'unknown' ? 'idle' : 'ready'),
  pod('report', 'm22-report', state === 'unknown' ? 'Reads it?' : state === 'found' ? 'Reads it all the time' : 'Refused: 403', state === 'unknown' ? 'idle' : 'warning'),
  object('secret', 'Secret m22-payroll', 'One app may read it', state === 'found' ? 'warning' : state === 'removed' ? 'ready' : 'idle'),
], ...(state === 'unknown' ? []
  : [works('backup', 'secret'), (state === 'found' ? works : blocked)('report', 'secret')]));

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
  'm22-node': {
    icon: 'node',
    summary: 'A worker has gone silent. Find out what happened on the machine and repair it.',
    intro: 'A worker has stopped reporting, but the machine is still on. kubectl can only show you that it is silent. The reason is on the node itself.',
    steps: [
      { id: 'start', name: 'Start', title: 'Let a node go silent', steps: setup, look: 'node/kv-lab-worker2 condition met', picture: silentNode('silent'), caption: 'Two workers, and the control plane hears from only one of them.', note: 'This takes about a minute, because the control plane waits before it gives up on a node.' },
      { id: 'outside', name: 'Outside', title: 'Look at it from the outside', steps: diagnose(0), look: 'Kubelet stopped posting node status', picture: silentNode('silent'), caption: 'The node counts as NotReady. Its Pod still shows Running, because that is the last thing anyone heard.' },
      { id: 'inside', name: 'Inside', title: 'Go to the machine', steps: diagnose(1), look: 'cluster-ca.crt: no such file or directory', picture: silentNode('found'), caption: 'systemd starts the kubelet again and again. Each time it stops, because a file is missing.', note: 'On a real node you would connect with SSH. Here, docker exec takes you there.' },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: solve(), look: 'ca.crt in the folder, cluster-ca.crt in the configuration',
        picture: silentNode('found'), caption: 'Is the file gone, or is its name wrong?',
        answer: { hint: 'Try it yourself first. The configuration of the kubelet is in /var/lib/kubelet/config.yaml on the node.', picture: silentNode('back'), caption: 'With the right path, the kubelet starts and reports again.' },
      },
      { id: 'verify', name: 'Verify', title: 'Check the node and its Pod', steps: finish, look: 'both workers Ready, and the Pod with 0 restarts', picture: silentNode('back'), caption: 'The Pod never stopped. You were back before the five minutes were over.' },
    ],
  },
  'm22-audit': {
    icon: 'lock',
    summary: 'Somebody reads a Secret all the time. Let the audit log tell you who.',
    intro: 'One app may read the payroll Secret once a night. Something reads it all day. The API server can tell you who, once it keeps a record.',
    steps: [
      { id: 'start', name: 'Start', title: 'Turn on the record', steps: setup, look: 'the API server keeps a record', picture: readers('unknown'), caption: 'Three apps, one Secret. From now on every read is written down.', note: 'kubectl does not answer while the API server restarts. The script waits for it.' },
      { id: 'who', name: 'Who', title: 'Ask the log', steps: diagnose(0), look: 'several reads by m22-report, one by m22-backup', picture: readers('found'), caption: 'm22-backup has read it once, as planned. m22-report reads it every few seconds.', note: 'You may see yourself as kubernetes-admin with a 404. kubectl looked for the Secret before it created it.' },
      { id: 'why', name: 'Why', title: 'Find out what allows it', steps: diagnose(1), look: 'm22-shared-access in the list', picture: readers('found'), caption: 'Two bindings point to the same Role. One of them belongs to m22-report.' },
      {
        id: 'fix', name: 'Fix', title: 'Take the access away', steps: solve(), look: 'rolebinding "m22-shared-access" deleted',
        picture: readers('found'), caption: 'What do you remove, so that the backup still works tonight?',
        answer: { hint: 'Try it yourself first. The Role is used by two apps, so look at the bindings.', picture: readers('removed'), caption: 'Without its binding, m22-report is refused. The backup keeps its own.' },
      },
      { id: 'verify', name: 'Verify', title: 'Look at the record again', steps: finish, look: 'answer 403, by m22-report, then yes', picture: readers('removed'), caption: 'The app still tries, and the log shows every refusal.', note: 'In a real case, also replace the password in the Secret. Whoever read it still knows it.' },
    ],
  },
};
