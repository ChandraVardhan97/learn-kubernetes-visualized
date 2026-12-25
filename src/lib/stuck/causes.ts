import type { Frame, SceneNode } from '../scene-types';
import { component, blocked, linked, machine, object, picture, pod, storage } from '../../data/lab-guides/format';
import { parseDescription, readRefusals, type Container, type Description, type Refusal } from './describe';

export interface Finding {
  id: string;
  title: string;
  /** The line in the pasted text that shows it. */
  evidence?: string;
  means: string;
  fix: string;
  commands: string[];
  picture: Frame;
  caption: string;
  lesson: string;
  practice?: { lab: string } | { puzzle: string };
}

/** Taints are listed last, because the control plane nearly always has one and is rarely the problem. */
const refusalKinds: { test: RegExp; id: string; says: (match: RegExpMatchArray) => string }[] = [
  { test: /^Insufficient cpu$/, id: 'cpu', says: () => 'Not enough CPU left' },
  { test: /^Insufficient memory$/, id: 'memory', says: () => 'Not enough memory left' },
  { test: /^Insufficient (\S+)$/, id: 'resource', says: match => `Not enough ${match[1]}` },
  { test: /didn't match Pod's node affinity\/selector|didn't match node selector/, id: 'selector', says: () => 'Labels do not match' },
  { test: /unbound immediate PersistentVolumeClaims/, id: 'claim', says: () => 'Claim has no volume' },
  { test: /cannot allocate all claims/, id: 'device', says: () => 'No device fits the claim' },
  { test: /untolerated taint(?:\(s\))?(?: \{([^}:]+))?/, id: 'taint', says: match => match[1] ? `Taint ${match[1]}` : 'Has a taint' },
];
const kindOf = (reason: string) => refusalKinds.find(kind => kind.test.test(reason));
function sayReason({ reason }: Refusal) {
  const kind = kindOf(reason);
  return kind ? kind.says(reason.match(kind.test)!) : reason.replace(/^node\(s\) /, '');
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const place = (at: Description) => at.namespace === 'default' ? '' : `-n ${at.namespace} `;
/** Changes belong in the object that makes the Pods. A changed Pod is lost when it is replaced. */
function template(at: Description) {
  const [kind, name] = at.owner?.split('/') ?? [];
  if (kind === 'ReplicaSet') return `Deployment ${name.replace(/-[^-]+$/, '')}`;
  return kind ? `${kind} ${name}` : 'the Pod';
}
const logs = (at: Description, container: Container) => `kubectl ${place(at)}logs ${at.name} -c ${container.name} --previous`;

function scheduling(at: Description): Finding | undefined {
  const event = at.events.filter(item => item.reason === 'FailedScheduling').at(-1);
  if (at.node || !event) return;
  const { total, refusals, other } = readRefusals(event.message);
  const known = refusals.filter(item => kindOf(item.reason)).sort((a, b) => Number(kindOf(a.reason)!.id === 'taint') - Number(kindOf(b.reason)!.id === 'taint') || b.nodes - a.nodes);
  const missingClaim = /persistentvolumeclaim "([^"]+)" (?:not found|is being deleted)/.exec(other)?.[1];
  const id = /unbound immediate PersistentVolumeClaims/.test(other) || missingClaim ? 'claim' : known[0] && kindOf(known[0].reason)!.id;
  if (!id) return;

  const groups: SceneNode[] = refusals.map((item, index) => machine(`group${index}`, plural(item.nodes, 'node'), sayReason(item), 'idle'));
  const nodes = picture([pod('pod', at.name, 'Pending', 'warning'), ...groups], ...groups.map(group => blocked('pod', group.id)));
  const nodesCaption = refusals.length > 1 ? 'Each node has its own reason. One node that says yes is enough.' : `All ${total} nodes refuse the Pod for the same reason.`;
  const shared = { evidence: event.message, picture: nodes, caption: nodesCaption };
  const claim = missingClaim ?? at.claims[0] ?? 'data';
  switch (id) {
    case 'cpu': case 'memory': case 'resource': {
      const what = id === 'cpu' ? 'CPU' : id === 'memory' ? 'memory' : known[0].reason.replace('Insufficient ', '');
      return {
        id, ...shared, title: `No node has enough ${what} left for this Pod`,
        means: `The scheduler adds up what Pods on a node have asked for, not what they use. This Pod asks for more ${what} than any node has left.`,
        fix: `Lower the ${what} request in ${template(at)}, remove something else that asks for a lot, or add a node with more room. ${id === 'resource' ? 'If no node lists this resource at all, its device plugin or driver is missing.' : 'Raising the limit changes nothing here, because the scheduler only looks at requests.'}`,
        commands: ['kubectl describe nodes'], lesson: 'm07-l01', practice: id === 'cpu' ? { puzzle: 'pending-cpu' } : { lab: 'm07' },
      };
    }
    case 'selector': return {
      id, ...shared, title: 'No node has the labels this Pod asks for',
      means: `A Pod with a node selector or required node affinity only goes to nodes with matching labels.${at.selectors ? ` This one asks for ${at.selectors}.` : ''}`,
      fix: `Compare the labels on your nodes with the rule in ${template(at)}. Correct the rule if it has a typo, or label the node that should run this Pod.`,
      commands: ['kubectl get nodes --show-labels'], lesson: 'm07-l02', practice: { lab: 'p02' },
    };
    case 'device': return {
      id, ...shared, title: 'No node has a device that fits the claim',
      means: 'The Pod asks for a device, such as a GPU, through a ResourceClaim. No device passes the conditions of the claim, or all matching ones are in use.',
      fix: `Compare the conditions in the claim with the devices in the ResourceSlices. If there is no slice for a node, its driver is not running. A claim template cannot be edited, so replace it and the Pods of ${template(at)}.`,
      commands: [`kubectl ${place(at)}describe resourceclaims`, 'kubectl get resourceslices -o yaml'], lesson: 'm21-l01', practice: { lab: 'm21-gpu' },
    };
    case 'taint': return {
      id, ...shared, title: 'The nodes are reserved, and this Pod has no permission',
      means: 'A taint keeps Pods off a node unless they have a matching toleration. This Pod does not tolerate the taints on these nodes.',
      fix: `Find out why the nodes are tainted. If the Pod belongs there, add a toleration to ${template(at)}. If the taint is a leftover, remove it. Kubernetes adds some taints itself, for example when a node is not ready, and then the node needs the repair.`,
      commands: ["kubectl get nodes -o custom-columns='NAME:.metadata.name,TAINTS:.spec.taints[*].key'"], lesson: 'm07-l02', practice: { puzzle: 'reserved-node' },
    };
    default: return {
      id, evidence: event.message, title: missingClaim ? `The Pod asks for claim ${missingClaim}, which does not exist` : 'The Pod is waiting for storage',
      means: missingClaim ? 'The Pod names a PersistentVolumeClaim that is not in its namespace.' : 'A PersistentVolumeClaim of this Pod has no volume yet. The Pod is only placed on a node once it does.',
      fix: missingClaim ? `Create the claim in namespace ${at.namespace}, or correct its name in ${template(at)}.` : 'Look at the events of the claim. The usual causes are a storage class that does not exist, no default storage class, or a provisioner that is not running.',
      commands: [`kubectl ${place(at)}describe pvc ${claim}`, 'kubectl get storageclass'], lesson: 'm09-l02', practice: { lab: 'p03' },
      picture: picture([pod('pod', at.name, 'Pending', 'warning'), object('claim', `Claim ${claim}`, missingClaim ? 'Does not exist' : 'Not bound', 'failed'), storage('volume', 'Volume', 'None yet')], linked('pod', 'claim'), blocked('claim', 'volume')),
      caption: missingClaim ? 'Without the claim, nobody asks for storage.' : 'The claim is waiting, so the Pod waits too.',
    };
  }
}

const exits: Record<number, string> = {
  0: 'Exit code 0 means the program finished without an error. A Pod from a Deployment is expected to keep running, so it is started again.',
  1: 'Exit code 1 means the program gave up on its own, usually with a message.',
  126: 'Exit code 126 usually means a shell found the program but could not run it.',
  127: 'Exit code 127 usually means a shell could not find the program.',
  137: 'Exit code 137 means something killed the program.',
  139: 'Exit code 139 means the program crashed while using memory.',
  143: 'Exit code 143 means the program was asked to stop.',
};

function container(at: Description, box: Container): Finding | undefined {
  const event = (...tests: RegExp[]) => tests.flatMap(test => at.events.filter(item => test.test(item.message)).at(-1)?.message ?? [])[0];
  const where = template(at);
  const label = box.init ? `init container ${box.name}` : `container ${box.name}`;
  const stopped = [box.reason, box.lastReason];
  const kubelet = component('kubelet', 'kubelet', 'Runs the Pod on its node');
  const loop = (detail: string) => picture([kubelet, pod('pod', at.name, detail, 'failed')], linked('kubelet', 'pod', 'starts it again'));

  if (stopped.includes('OOMKilled')) return {
    id: 'oom', title: `The ${label} uses more memory than it may`, evidence: 'Reason: OOMKilled',
    means: `The container went over its memory limit${box.memoryLimit ? ` of ${box.memoryLimit}` : ', or the node ran out of memory'}, so Linux stopped it.`,
    fix: `Find out whether the app needs this much or leaks memory. If it needs it, raise the memory limit and request in ${where}.`,
    commands: [`kubectl ${place(at)}top pod ${at.name} --containers`, logs(at, box)], lesson: 'm17-l01', practice: { lab: 'm17' },
    picture: picture([pod('pod', at.name, 'OOMKilled', 'failed'), object('limit', 'Memory limit', box.memoryLimit ?? 'Set in the Pod', 'warning')], blocked('pod', 'limit')),
    caption: 'The limit is a hard line. Crossing it ends the container.',
  };
  if (/^(ErrImagePull|ImagePullBackOff|InvalidImageName|ErrImageNeverPull|ImageInspectError)$/.test(box.reason)) {
    const text = event(/^Failed to pull image/, /image/i) ?? box.reason;
    const [why, fix] = /denied|unauthorized|forbidden|authentication/i.test(text)
      ? ['The registry refused. The image is private, or the name is wrong. Many registries give the same answer for both.', `Check the name first. If the image is private, add an image pull Secret and name it in ${where}.`]
      : /toomanyrequests|rate limit/i.test(text) ? ['The registry says there were too many pulls.', 'Wait, sign in to the registry with an image pull Secret, or use a registry mirror.']
        : /no such host|timeout|timed out|connection refused|network is unreachable/i.test(text) ? ['The node could not reach the registry.', 'Check the network, DNS and any proxy on the node, and check the registry name for a typo.']
          : /not found|manifest unknown/i.test(text) ? ['The registry has no image with this name and tag.', `Check the name and the tag for a typo, then correct the image in ${where}.`]
            : ['The node could not get this image.', `Read the event below, then check the image in ${where}.`];
    return {
      id: 'image', title: `The image for ${label} cannot be pulled`, evidence: text, means: `${why} The container cannot start until the image is on the node.`, fix,
      commands: [`kubectl ${place(at)}get pod ${at.name} -o jsonpath='{.spec.containers[*].image}'`], lesson: 'm01-l02', practice: { puzzle: 'stuck-rollout' },
      picture: picture([pod('pod', at.name, 'Waiting', 'warning'), component('registry', 'Registry', box.image, 'failed')], blocked('pod', 'registry')),
      caption: 'Kubernetes keeps trying, and waits longer each time.',
    };
  }
  if (/^CreateContainer(Config)?Error$/.test(box.reason)) {
    const text = event(/^Error: .*(configmap|secret|key)/i, /^Error: /);
    const missing = text?.match(/(configmap|secret) "([^"]+)" not found/i);
    const key = text?.match(/couldn't find key (\S+) in (\w+) (\S+)/);
    return {
      id: 'config', title: missing ? `${missing[1].toLowerCase() === 'secret' ? 'Secret' : 'ConfigMap'} ${missing[2]} does not exist` : key ? `${key[2]} ${key[3]} has no key ${key[1]}` : `The settings for ${label} cannot be put together`,
      evidence: text ?? `Reason: ${box.reason}`, means: `The Pod is on a node and the image is there, but ${label} needs settings that are missing. It cannot start without them.`,
      fix: `Create what is missing in namespace ${at.namespace}, or correct the name in ${where}. The container starts by itself after that.`,
      commands: [`kubectl ${place(at)}get configmaps,secrets`], lesson: 'm04-l03', practice: { lab: 'p05' },
      picture: picture([pod('pod', at.name, 'Cannot start', 'warning'), object('settings', missing ? `${missing[1].toLowerCase() === 'secret' ? 'Secret' : 'ConfigMap'} ${missing[2]}` : 'Settings', key ? `No key ${key[1]}` : 'Not found', 'failed')], blocked('pod', 'settings')),
      caption: 'The Pod has a node, but not its settings.',
    };
  }
  if (box.reason === 'RunContainerError' || stopped.includes('StartError')) return {
    id: 'command', title: `The command of ${label} cannot be started`, evidence: box.message || event(/^Error: /),
    means: 'The image is on the node, but the program named in the command cannot be started. Usually it is not in the image, or it is not allowed to run.',
    fix: `Check command and args in ${where}. "command" replaces what the image starts by default, so leave it out if you do not need it.`,
    commands: [`kubectl ${place(at)}get pod ${at.name} -o jsonpath='{.spec.containers[*].command}'`], lesson: 'm01-l01',
    picture: loop('Cannot start'), caption: 'There is no program to run, so there are no logs either.',
  };
  if (!box.ready && box.restarts > 0 && event(/failed (liveness|startup) probe/)) {
    const kind = event(/failed startup probe/) ? 'startup' : 'liveness';
    return {
      id: 'liveness', title: `Kubernetes keeps restarting ${label}, because its ${kind} probe fails`, evidence: event(new RegExp(`^${kind} probe failed`, 'i')),
      means: `The app may be running well. The ${kind} probe says otherwise, so the kubelet stops the container and starts it again.`,
      fix: `Check the path, port and timing of the ${kind} probe in ${where}. ${kind === 'liveness' ? 'If the app is slow to start, give it a startup probe.' : 'Give the app more time with a higher failureThreshold.'}`,
      commands: [logs(at, box)], lesson: 'm05-l03', practice: { puzzle: 'never-ready' },
      picture: picture([{ ...kubelet, detail: `Asks: are you ${kind === 'liveness' ? 'alive' : 'started'}?` }, pod('pod', at.name, 'Restarting', 'failed')], blocked('kubelet', 'pod', 'probe fails')),
      caption: 'A failed probe here means a restart.',
    };
  }
  if (box.reason === 'CrashLoopBackOff' || (!box.ready && box.restarts > 0 && (box.state === 'Terminated' || box.lastReason === 'Error'))) return {
    id: 'crash', title: box.exitCode === 0 ? `The ${label} finishes, and is started again` : `The ${label} starts, then stops`, evidence: event(/^Back-off restarting/) ?? `Restart Count: ${box.restarts}`,
    means: `${box.exitCode === undefined ? '' : `${exits[box.exitCode] ?? `The program ended with exit code ${box.exitCode}.`} `}Kubernetes starts it again, and waits longer each time.`,
    fix: box.exitCode === 0 ? 'If the work is meant to end, run it as a Job. If it should keep running, the command has to stay in the foreground.' : `Read what the app said before it stopped. Look for a missing setting, a wrong address or a file it cannot open, and correct that in ${where} or in the app.`,
    commands: [logs(at, box)], lesson: 'm12-l01', practice: { lab: 'p05' },
    picture: loop(box.exitCode === 0 ? 'Finished' : 'CrashLoopBackOff'), caption: 'The restarts are a result. The reason is in the logs.',
  };
  if (!box.ready && box.state === 'Running') {
    const text = event(/^Readiness probe (failed|errored)/i);
    if (text || box.readiness) return {
      id: 'readiness', title: `The ${label} runs, but it is not ready`, evidence: text ?? `Readiness: ${box.readiness}`,
      means: 'The readiness probe fails, so Services do not send requests to this Pod. Kubernetes does not restart it for this.',
      fix: `Check the path and port of the readiness probe in ${where}. If they are right, the app itself says it cannot work yet, so read its logs.`,
      commands: [`kubectl ${place(at)}logs ${at.name} -c ${box.name}`], lesson: 'm05-l03', practice: { puzzle: 'never-ready' },
      picture: picture([{ id: 'service', label: 'Service', detail: 'Sends to ready Pods', type: 'service' }, pod('pod', at.name, 'Running, not ready', 'warning')], blocked('service', 'pod', 'no requests')),
      caption: 'Running and ready are two different things.',
    };
  }
}

function mount(at: Description): Finding | undefined {
  const text = at.events.filter(item => /^Failed(Mount|AttachVolume)$/.test(item.reason)).at(-1)?.message;
  if (!text || at.containers.some(item => item.state === 'Running')) return;
  const missing = text.match(/(configmap|secret) "([^"]+)" not found/i);
  const name = missing && `${missing[1].toLowerCase() === 'secret' ? 'Secret' : 'ConfigMap'} ${missing[2]}`;
  return {
    id: 'mount', title: name ? `The Pod wants to mount ${name}, which does not exist` : 'A volume cannot be mounted', evidence: text,
    means: 'The Pod has a node, but the kubelet cannot prepare one of its volumes. No container starts before every volume is there.',
    fix: name ? `Create ${name} in namespace ${at.namespace}, or correct its name in ${template(at)}. The kubelet tries again by itself.` : 'Read the event. A disk may still be attached to another node, or the storage driver on this node may not be running.',
    commands: [name ? `kubectl ${place(at)}get configmaps,secrets` : `kubectl ${place(at)}get pvc`], lesson: 'm12-l02', practice: { lab: name ? 'm03' : 'p03' },
    picture: picture([pod('pod', at.name, 'ContainerCreating', 'warning'), name ? object('volume', name, 'Not found', 'failed') : storage('volume', 'Volume', 'Not mounted', 'failed')], blocked('pod', 'volume')),
    caption: 'The containers wait until every volume is in place.',
  };
}

export type Answer =
  | { kind: 'empty' }
  /** `next` is the command to run, when the text already names the Pod. */
  | { kind: 'not-describe'; hint: string; next?: string }
  | { kind: 'healthy'; pod: Description; restarts: number }
  | { kind: 'unknown'; pod: Description; warning?: string }
  | { kind: 'found'; pod: Description; finding: Finding };

/** Most people paste what they saw first: the list of Pods, or one error. Say what to run next. */
function redirect(text: string): { hint: string; next?: string } {
  const lines = text.replace(/\r/g, '').split('\n').map(line => line.trim());
  const header = lines.findIndex(line => /^(NAMESPACE\s+)?NAME\s+READY\s+STATUS/.test(line));
  if (header >= 0) {
    const spaced = lines[header].startsWith('NAMESPACE');
    const stuck = lines.slice(header + 1).flatMap(line => {
      const [namespace, name, ready, status] = spaced ? line.split(/\s+/) : ['', ...line.split(/\s+/)];
      const [now, wanted] = ready?.match(/^(\d+)\/(\d+)$/)?.slice(1).map(Number) ?? [];
      return wanted === undefined || status === 'Completed' || (status === 'Running' && now === wanted) ? [] : [{ namespace, name, status, ready }];
    })[0];
    if (!stuck) return { hint: 'This is a list of Pods, and none of them looks stuck. If requests still fail, look at the Service in front of them.' };
    return {
      hint: `This list shows that ${stuck.name} is stuck (${stuck.status}, ${stuck.ready} ready), but not why. Run this command, then paste everything it prints.${spaced ? '' : ' If you used -n to list your Pods, add it here too.'}`,
      next: `kubectl ${stuck.namespace ? `-n ${stuck.namespace} ` : ''}describe pod ${stuck.name}`,
    };
  }
  const paste = 'Run kubectl describe pod with the name of your Pod, and paste everything it prints, from "Name:" to the last line under "Events:".';
  if (/^(apiVersion|kind):/m.test(text)) return { hint: `This looks like YAML. It does not say what went wrong. ${paste}` };
  return { hint: `One error or a part of the text is not enough to find the cause. ${paste}` };
}

export function explain(text: string): Answer {
  if (!text.trim()) return { kind: 'empty' };
  const at = parseDescription(text);
  if (!at) return { kind: 'not-describe', ...redirect(text) };
  // An init container runs first, so its problem comes first.
  const finding = scheduling(at) ?? at.containers.filter(item => !item.ready && !(item.init && item.reason === 'Completed')).map(item => container(at, item)).find(Boolean) ?? mount(at);
  if (finding) return { kind: 'found', pod: at, finding };
  if (at.status === 'Running' && at.containers.filter(item => !item.init).every(item => item.ready)) return { kind: 'healthy', pod: at, restarts: Math.max(...at.containers.map(item => item.restarts)) };
  return { kind: 'unknown', pod: at, warning: at.events.filter(item => item.type === 'Warning').at(-1)?.message };
}
