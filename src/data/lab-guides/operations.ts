import {
  blocked, component, diagnose, finish, linked, machine, object, picture, pod, setup, solve, works,
  type LabGuides,
} from './format';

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

export const operationsGuides: LabGuides = {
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
