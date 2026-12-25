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

/**
 * Several nodes can refuse for several reasons. The lowest rank is explained.
 * A label or a taint often rules out nodes on purpose, so the reason of the nodes that are left matters more.
 */
const refusalKinds: { test: RegExp; id: string; rank?: number; says: (match: RegExpMatchArray) => string }[] = [
  { test: /^Insufficient cpu$/, id: 'cpu', says: () => 'Not enough CPU left' },
  { test: /^Insufficient memory$/, id: 'memory', says: () => 'Not enough memory left' },
  { test: /^Insufficient (\S+)$/, id: 'resource', says: match => `Not enough ${match[1]}` },
  { test: /^Too many pods$/, id: 'pod-limit', says: () => 'Has its maximum of Pods' },
  { test: /pod topology spread constraints/, id: 'spread', says: () => 'Breaks a spread rule' },
  { test: /pod anti-affinity rules|pods anti-affinity rules/, id: 'spread', says: () => 'Has a Pod to stay away from' },
  { test: /pod affinity rules/, id: 'spread', says: () => 'Lacks a Pod to be near' },
  { test: /free ports for the requested pod ports/, id: 'ports', says: () => 'Port is taken' },
  { test: /volume node affinity conflict|didn't match PersistentVolume's node affinity/, id: 'zone', says: () => 'Cannot reach the volume' },
  { test: /were unschedulable/, id: 'cordoned', rank: 1, says: () => 'Closed for new Pods' },
  { test: /didn't match Pod's node affinity\/selector|didn't match node selector/, id: 'selector', rank: 2, says: () => 'Labels do not match' },
  { test: /unbound immediate PersistentVolumeClaims/, id: 'claim', says: () => 'Claim has no volume' },
  { test: /cannot allocate all claims/, id: 'device', says: () => 'No device fits the claim' },
  { test: /untolerated taint(?:\(s\))?(?: \{([^}:]+))?/, id: 'taint', rank: 2, says: match => match[1] ? `Taint ${match[1]}` : 'Has a taint' },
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
  const known = refusals.filter(item => kindOf(item.reason)).sort((a, b) => (kindOf(a.reason)!.rank ?? 0) - (kindOf(b.reason)!.rank ?? 0) || b.nodes - a.nodes);
  const count = (id: string) => refusals.filter(item => kindOf(item.reason)?.id === id).reduce((sum, item) => sum + item.nodes, 0);
  const noNodes = /no nodes available to schedule pods/.test(event.message);
  const missingClaim = /persistentvolumeclaim "([^"]+)" (?:not found|is being deleted)/.exec(other)?.[1];
  const id = /unbound immediate PersistentVolumeClaims/.test(other) || missingClaim ? 'claim' : noNodes ? 'cordoned' : known[0] && kindOf(known[0].reason)!.id;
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
    case 'pod-limit': return {
      id, ...shared, title: 'The node already runs as many Pods as it may',
      means: 'Every node has a maximum number of Pods, no matter how much CPU and memory is left. The usual maximum is 110, and some cloud networks set it much lower on small machines.',
      fix: 'Remove Pods that nobody needs, or add a node. If this happens often, look at the maximum: larger machines, or another setting of the network plugin, may allow more.',
      commands: ["kubectl get nodes -o custom-columns='NAME:.metadata.name,MAX_PODS:.status.allocatable.pods'"], lesson: 'm17-l03', practice: { lab: 'm07' },
    };
    case 'spread': return {
      id, ...shared, title: 'The rules about other Pods leave no node for this one',
      means: 'This Pod has a rule about where it may run next to other Pods: away from them, close to them, or spread evenly. No node can meet that rule now.',
      fix: `Count the nodes and the Pods the rule is about. A rule of one Pod per node needs as many nodes as Pods. Add a node, run fewer copies, or turn the rule in ${template(at)} from required into preferred.`,
      commands: [`kubectl ${place(at)}get pods -o wide --show-labels`], lesson: 'm07-l03', practice: { lab: 'm07' },
    };
    case 'ports': return {
      id, ...shared, title: 'The port this Pod wants on the node is already taken',
      means: 'The Pod asks for a hostPort, a port of the machine itself. Only one Pod on each node can have the same one.',
      fix: `Most Pods do not need a hostPort. Remove it from ${template(at)} and put a Service in front instead. If the port is needed, run at most one of these Pods per node.`,
      commands: [`kubectl get pods -A -o custom-columns='NAME:.metadata.name,NODE:.spec.nodeName,PORTS:.spec.containers[*].ports[*].hostPort'`], lesson: 'm06-l01', practice: { lab: 'm07' },
    };
    case 'zone': return {
      id, evidence: event.message, title: 'The volume is in one place, and the Pod can only go to another',
      means: 'Many disks can only be used from one zone, or from one node. The scheduler has to put the Pod there, but the nodes in that place refuse it.',
      fix: `Find out where the volume is, then why no node there is suitable: it may be full, gone, or ruled out by a node selector in ${template(at)}. For new claims, a storage class with volumeBindingMode WaitForFirstConsumer creates the disk where the Pod can run.`,
      commands: [`kubectl ${place(at)}get pvc ${claim}`, 'kubectl describe pv <volume>'], lesson: 'm09-l02', practice: { lab: 'p03' },
      picture: picture([pod('pod', at.name, 'Pending', 'warning'), machine('node', 'Other nodes', 'Cannot reach the volume', 'idle'), storage('volume', `Volume of ${claim}`, 'Tied to one place')], blocked('pod', 'node'), blocked('node', 'volume')),
      caption: 'The Pod has to go where the volume is.',
    };
    case 'cordoned': return {
      id, evidence: event.message, title: noNodes ? 'The cluster has no nodes' : 'The nodes are closed for new Pods',
      means: noNodes ? 'There is no machine to run the Pod on. The cluster may have scaled down to nothing, or new machines cannot join.' : 'Somebody cordoned these nodes, usually before maintenance or an upgrade. Running Pods stay, but no new ones are let in.',
      fix: noNodes ? 'Look at your node group or autoscaler and find out why it has no machines. The Pod starts by itself once a node is there.' : 'Check whether the maintenance is still going on. If it is finished, open the node again with kubectl uncordon and its name.',
      commands: ['kubectl get nodes'], lesson: noNodes ? 'm22-l01' : 'm10-l03', practice: noNodes ? { lab: 'm22-node' } : { puzzle: 'blocked-drain' },
      picture: noNodes ? picture([pod('pod', at.name, 'Pending', 'warning'), machine('node', 'Nodes', 'None', 'failed')], blocked('pod', 'node')) : nodes,
      caption: noNodes ? 'A Pod needs a node to run on.' : 'A closed node keeps what it has, and takes nothing new.',
    };
    case 'selector': return {
      id, ...shared, title: count('taint') ? 'No node open to this Pod has the labels it asks for' : 'No node has the labels this Pod asks for',
      means: `A Pod with a node selector or required node affinity only goes to nodes with matching labels.${at.selectors ? ` This one asks for ${at.selectors}.` : ''}${count('taint') ? ` ${plural(count('taint'), 'node')} also ${count('taint') === 1 ? 'has' : 'have'} a taint that keeps it out. A control plane node nearly always does.` : ''}`,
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
      means: 'A taint keeps Pods off a node unless they have a matching toleration. This Pod does not tolerate the taints on these nodes.' + (count('selector') ? ` It cannot use the other ${plural(count('selector'), 'node')} either, because the labels do not match.` : ''),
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
    const refused = at.events.filter(item => item.reason === 'FailedToRetrieveImagePullSecret').at(-1)?.message;
    const pullSecret = refused?.match(/\(([^)]+)\)/)?.[1];
    const [why, fix] = pullSecret ? [`The Pod names the image pull Secret ${pullSecret}, which is not in its namespace. So the node asked without a password, and was refused.`, `Create the Secret in namespace ${at.namespace}, or correct its name in ${where}. A Secret in another namespace does not count.`]
      : /denied|unauthorized|forbidden|authentication/i.test(text)
      ? ['The registry refused. The image is private, or the name is wrong. Many registries give the same answer for both.', `Check the name first. If the image is private, add an image pull Secret and name it in ${where}.`]
      : /toomanyrequests|rate limit/i.test(text) ? ['The registry says there were too many pulls.', 'Wait, sign in to the registry with an image pull Secret, or use a registry mirror.']
        : /no such host|timeout|timed out|connection refused|network is unreachable/i.test(text) ? ['The node could not reach the registry.', 'Check the network, DNS and any proxy on the node, and check the registry name for a typo.']
          : /not found|manifest unknown/i.test(text) ? ['The registry has no image with this name and tag.', `Check the name and the tag for a typo, then correct the image in ${where}.`]
            : ['The node could not get this image.', `Read the event below, then check the image in ${where}.`];
    return {
      id: 'image', title: pullSecret ? `The Secret ${pullSecret} for pulling the image is missing` : `The image for ${label} cannot be pulled`, evidence: pullSecret ? refused : text, means: `${why} The container cannot start until the image is on the node.`, fix,
      commands: [pullSecret ? `kubectl ${place(at)}get secrets` : `kubectl ${place(at)}get pod ${at.name} -o jsonpath='{.spec.containers[*].image}'`], lesson: 'm01-l02', practice: { puzzle: 'stuck-rollout' },
      picture: picture([pod('pod', at.name, 'Waiting', 'warning'), component('registry', 'Registry', box.image, 'failed')], blocked('pod', 'registry')),
      caption: 'Kubernetes keeps trying, and waits longer each time.',
    };
  }
  if (/^CreateContainer(Config)?Error$/.test(box.reason)) {
    const text = event(/^Error: .*(configmap|secret|key)/i, /^Error: /);
    const root = [text, box.message].find(line => line && /runAsNonRoot/.test(line));
    if (root) return {
      id: 'nonroot', title: `The ${label} would run as root, and that is not allowed`, evidence: root,
      means: 'The Pod says runAsNonRoot: true. The image starts as root, or gives its user a name instead of a number, and then Kubernetes cannot tell. So it does not start the container.',
      fix: `Set runAsUser in ${where} to a number that the image can work with, or use an image made to run without root. Turning the rule off also works, but gives up the protection.`,
      commands: [`kubectl ${place(at)}get pod ${at.name} -o jsonpath='{.spec.securityContext} {.spec.containers[*].securityContext}'`], lesson: 'm11-l02', practice: { lab: 'm11' },
      picture: picture([pod('pod', at.name, 'Cannot start', 'warning'), object('rule', 'runAsNonRoot', 'Root is not allowed', 'warning')], blocked('pod', 'rule')),
      caption: 'The rule is checked before the container starts.',
    };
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
  const starting = !box.restarts && box.state === 'Running' && event(/^Startup probe (failed|errored)/i);
  if (!box.ready && (starting || box.restarts > 0 && event(/failed (liveness|startup) probe/))) {
    const kind = starting || event(/failed startup probe/) ? 'startup' : 'liveness';
    return {
      id: 'liveness', title: starting ? `The ${label} runs, but has not passed its startup probe` : `Kubernetes keeps restarting ${label}, because its ${kind} probe fails`, evidence: event(new RegExp(`^${kind} probe failed`, 'i')),
      means: starting ? 'The startup probe asks whether the app is up. Until it says yes, the Pod is not ready and gets no requests. After too many failures, the container is restarted.' : `The app may be running well. The ${kind} probe says otherwise, so the kubelet stops the container and starts it again.`,
      fix: `Check the path, port and timing of the ${kind} probe in ${where}. ${kind === 'liveness' ? 'If the app is slow to start, give it a startup probe.' : 'Give the app more time with a higher failureThreshold.'}`,
      commands: [starting ? `kubectl ${place(at)}logs ${at.name} -c ${box.name}` : logs(at, box)], lesson: 'm05-l03', practice: { puzzle: 'never-ready' },
      picture: picture([{ ...kubelet, detail: `Asks: are you ${kind === 'liveness' ? 'alive' : 'started'}?` }, pod('pod', at.name, starting ? 'Starting' : 'Restarting', starting ? 'warning' : 'failed')], blocked('kubelet', 'pod', 'probe fails')),
      caption: starting ? 'The other probes wait until this one passes.' : 'A failed probe here means a restart.',
    };
  }
  if (at.status === 'Failed' && box.state === 'Terminated' && box.exitCode) return {
    id: 'failed', title: `The ${label} ended with an error, and is not started again`, evidence: `Exit Code: ${box.exitCode}`,
    means: `${exits[box.exitCode] ?? `The program ended with exit code ${box.exitCode}.`} The restart policy of this Pod says to leave it that way, which is normal for a Pod of a Job.`,
    fix: `Read what the program said before it ended, and correct that. This Pod does not try again. ${/^Job\//.test(at.owner ?? '') ? 'Its Job may start a new one until it reaches its backoffLimit.' : 'Delete it and create it again.'}`,
    commands: [`kubectl ${place(at)}logs ${at.name} -c ${box.name}`], lesson: 'm10-l02', practice: { lab: 'm10' },
    picture: picture([pod('pod', at.name, 'Failed', 'failed'), object('policy', 'Restart policy', 'Do not start again')], linked('pod', 'policy')),
    caption: 'A failed Pod stays, so you can still read its logs.',
  };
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
  if (/^Multi-Attach error|already (used by pod|exclusively attached)/.test(text)) return {
    id: 'multi-attach', title: 'The disk is still attached to another node', evidence: text,
    means: 'This kind of disk can be attached to one node at a time. An older Pod on another node still has it, or that node has stopped answering and never let go.',
    fix: `Find the Pod that holds the disk. If it is shutting down, wait. If two Pods share the disk by mistake, for example during a rolling update, set the update strategy of the Deployment to Recreate. If its node is gone for good, remove that node from the cluster.`,
    commands: [`kubectl ${place(at)}get pods -o wide`, 'kubectl get volumeattachments'], lesson: 'm09-l01', practice: { lab: 'm09' },
    picture: picture([pod('pod', at.name, 'ContainerCreating', 'warning'), storage('volume', 'Disk', 'Attached elsewhere', 'warning'), machine('node', 'Another node', 'Still holds it')], blocked('pod', 'volume'), linked('node', 'volume')),
    caption: 'The old node has to let go first.',
  };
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

/** Trouble with the Pod as a whole, which its containers do not show. */
function wholePod(at: Description): Finding | undefined {
  const last = (reason: string) => at.events.filter(item => item.reason === reason).at(-1)?.message;
  const leaving = at.status.startsWith('Terminating');
  const inside = at.containers.filter(item => !item.init);
  const readyInside = inside.every(item => item.ready);
  const failedGate = at.gates.find(gate => gate.value !== 'True');
  const node = at.node?.split('/')[0] ?? 'The node';

  // The event comes a few seconds before the Pod itself says so.
  if (at.reason === 'Evicted' || last('Evicted')) {
    const text = at.message ?? last('Evicted') ?? 'Reason: Evicted';
    const own = /exceed/i.test(text);
    return {
      id: 'evicted', title: own ? 'The Pod used more disk than it may, and was removed' : 'The node ran short, and removed this Pod', evidence: text,
      means: own ? 'Logs, files in the container and emptyDir volumes all count as temporary disk space. This Pod went over its limit.' : 'When a node is short of memory or disk, the kubelet ends Pods to save the rest. Pods that use more than they asked for go first.',
      fix: own ? `Find out what fills the disk. Write less, or raise the limit in ${template(at)}. Files that must be kept belong on a volume.` : `Look at what fills the node. Give ${template(at)} memory requests that match what it uses, so it is not among the first to go. This Pod does not come back. ${at.owner ? `The ${at.owner.split('/')[0]} it belongs to starts a new one, so you can delete this one.` : 'Create it again once the node has recovered.'}`,
      commands: [`kubectl describe node ${node === 'The node' ? '<node>' : node}`], lesson: 'm17-l01', practice: { lab: 'm17' },
      picture: picture([machine('node', node, own ? 'Watches the limits' : 'Short of memory or disk', own ? 'idle' : 'warning'), pod('pod', at.name, 'Evicted', 'failed')], blocked('node', 'pod', 'removed')),
      caption: 'An evicted Pod is over. It does not start again.',
    };
  }
  if (at.reason === 'DeadlineExceeded' || last('DeadlineExceeded')) return {
    id: 'failed', title: 'The Pod took longer than it may, and was stopped', evidence: at.message ?? last('DeadlineExceeded') ?? 'Reason: DeadlineExceeded',
    means: 'The Pod has an activeDeadlineSeconds. When that time was up, Kubernetes stopped it, finished or not.',
    fix: `Find out why it took so long. If it needs the time, raise activeDeadlineSeconds in ${template(at)}. This Pod does not start again.`,
    commands: [`kubectl ${place(at)}get pod ${at.name} -o jsonpath='{.spec.activeDeadlineSeconds}'`], lesson: 'm10-l02', practice: { lab: 'm10' },
    picture: picture([pod('pod', at.name, 'Failed', 'failed'), object('limit', 'Deadline', 'Time is up', 'warning')], blocked('pod', 'limit')),
    caption: 'The deadline counts from the start of the Pod.',
  };
  // A silent node cannot report. The containers keep their last known state, and only the Ready condition changes.
  if (at.ready === false && at.node && readyInside && !failedGate && (last('NodeNotReady') || !leaving && at.containersReady)) return {
    id: 'node-down', title: `The node ${node} has stopped answering`, evidence: last('NodeNotReady') ?? 'Ready  False',
    means: `Everything this text says about the containers is old, because the node no longer reports. ${leaving ? 'The Pod is marked for deletion, but the node cannot confirm that it stopped, so it stays.' : 'After about five minutes Kubernetes marks the Pod for deletion. If it belongs to a Deployment, a new one starts elsewhere.'}`,
    fix: 'Find out what happened to the machine: it may be off, cut off from the network, or its kubelet has stopped. If it never comes back, remove the node from the cluster, and its Pods go with it.',
    commands: ['kubectl get nodes', `kubectl describe node ${node}`], lesson: 'm22-l01', practice: { lab: 'm22-node' },
    picture: picture([component('control', 'Control plane', 'Hears nothing'), machine('node', node, 'NotReady', 'failed'), pod('pod', at.name, leaving ? 'Terminating' : 'State unknown', 'warning')], blocked('control', 'node'), linked('node', 'pod')),
    caption: 'No news from the node means no news about its Pods.',
  };
  // While the time to stop is not over, kubectl prints "lasts <invalid>".
  const early = leaving && /<invalid>/.test(at.status);
  // Once every container has stopped, kubectl prints Succeeded or Failed, even for a deleted Pod. Only the event tells.
  const stopped = /^(Succeeded|Failed)$/.test(at.status) && !at.reason && at.events.at(-1)?.reason === 'Killing';
  if (leaving || stopped) return {
    id: 'terminating', title: early ? 'The Pod is shutting down, and still has time' : stopped ? 'The Pod was stopped, but is not gone' : 'The Pod is shutting down, and is not finished',
    evidence: stopped ? at.events.at(-1)!.message : `Status: ${at.status}`,
    means: early ? `A deleted Pod gets time to stop${at.grace ? `, here ${at.grace}` : ''}, and that time is not over. The program was asked to stop and has not done so yet.`
      : stopped ? 'Its containers have stopped, so the node has done its part. If the Pod stays in the list as Terminating, a finalizer holds it.'
        : `A deleted Pod gets time to stop${at.grace ? `, here ${at.grace}` : ''}. That time is over, so either a finalizer holds it, or its node cannot finish the clean-up.`,
    fix: early ? `Wait until the time is over. Then Kubernetes stops the program by force. If this happens every time, make the program stop when it gets the signal SIGTERM, or lower terminationGracePeriodSeconds in ${template(at)}.` : 'Look for finalizers with the command below. A finalizer means that some controller still has work to do, so repair that controller first. Deleting with --force only makes Kubernetes forget the Pod. The program may still be running on the node, which can damage the data of a database.',
    commands: [early ? `kubectl ${place(at)}get pod ${at.name} --watch` : `kubectl ${place(at)}get pod ${at.name} -o jsonpath='{.metadata.deletionTimestamp} {.metadata.finalizers}'`], lesson: 'm10-l03', practice: early ? undefined : { lab: 'm14' },
    picture: early ? picture([component('kubelet', 'kubelet', 'Asked it to stop, and waits'), pod('pod', at.name, 'Terminating', 'warning')], linked('kubelet', 'pod', 'SIGTERM')) : picture([pod('pod', at.name, 'Terminating', 'warning'), object('hold', 'Finalizer', 'If there is one, it holds the Pod')], linked('hold', 'pod')),
    caption: early ? 'First a request, and force only when the time is over.' : 'The Pod is only gone when everybody has let go of it.',
  };
  if (failedGate && at.ready === false && readyInside) return {
    id: 'gate', title: 'The containers are ready, but something outside has not said yes', evidence: `${failedGate.name}  ${failedGate.value}`,
    means: `This Pod has a readiness gate, ${failedGate.name}. A controller outside the Pod, often one for a load balancer, has to confirm it. Until then the Pod does not count as ready.`,
    fix: `Check that the controller for this gate is running, and read its logs. ${/elbv2|target-health/.test(failedGate.name) ? 'For an AWS load balancer, the target must also pass its health check, so check the path, the port and the security groups.' : 'If nothing looks after this gate any more, remove it where it was added.'}`,
    commands: [`kubectl ${place(at)}get pod ${at.name} -o jsonpath='{.status.conditions}'`, 'kubectl get pods -A'], lesson: 'm05-l03', practice: { puzzle: 'never-ready' },
    picture: picture([pod('pod', at.name, 'Containers ready', 'warning'), component('controller', 'Outside controller', 'Has not confirmed', 'warning')], blocked('controller', 'pod', 'no answer')),
    caption: 'Ready containers are not enough when a Pod has a gate.',
  };
}

/** What a Pod that has a node still waits for before its containers can run. */
function preparing(at: Description): Finding | undefined {
  if (!at.containers.every(item => item.state === 'Waiting' || item.state === 'Running' && item.init || item.reason === 'Completed')) return;
  const lastOf = (test: RegExp) => at.events.findLastIndex(item => test.test(item.reason));
  const sandbox = lastOf(/^FailedCreatePodSandBox$/);
  if (sandbox >= 0 && sandbox > lastOf(/^(Pulling|Pulled|Created|Started)$/)) {
    const text = at.events[sandbox].message;
    const full = /no IP addresses available|failed to assign an IP address/i.test(text);
    const network = full || /network|cni/i.test(text);
    return {
      id: 'network', title: full ? 'There is no free IP address for this Pod' : network ? 'The node cannot connect this Pod to the network' : 'The node cannot prepare a place for this Pod', evidence: text,
      means: full ? 'Every Pod needs its own IP address, and the range for this node or subnet is used up.' : network ? 'A network plugin gives every Pod an address before its containers start. On this node, the plugin fails.' : 'Before any container starts, the container runtime sets up an empty shell for the Pod. That fails on this node.',
      fix: full ? 'Remove Pods that nobody needs, use another node or subnet, or give the cluster a larger range.' : `The cause is on the node, not in your app. Check that the Pods of the network plugin (such as Calico, Cilium or Flannel) run on ${at.node?.split('/')[0] ?? 'this node'}, and read their logs.`,
      commands: ['kubectl -n kube-system get pods -o wide'], lesson: 'm08-l01', practice: { lab: 'm08' },
      picture: picture([component('plugin', network ? 'Network plugin' : 'Container runtime', full ? 'No address left' : 'Fails', 'failed'), pod('pod', at.name, 'ContainerCreating', 'warning')], blocked('plugin', 'pod', full ? 'no address' : 'fails')),
      caption: 'No network, no containers.',
    };
  }
  const pulling = lastOf(/^Pulling$/);
  if (pulling >= 0 && pulling > lastOf(/^(Pulled|Failed|BackOff)$/)) return {
    id: 'pulling', title: 'The node is still downloading the image', evidence: at.events[pulling].message,
    means: 'This is not an error. The container starts when the whole image is on the node. A large image can take minutes the first time.',
    fix: 'Give it a few minutes. If it takes very long every time, make the image smaller, or check the connection between the node and the registry.',
    commands: [`kubectl ${place(at)}get pod ${at.name} --watch`], lesson: 'm01-l02',
    picture: picture([component('registry', 'Registry', 'Sends the image'), pod('pod', at.name, 'ContainerCreating', 'warning')], linked('registry', 'pod', 'downloading')),
    caption: 'The next Pod on this node starts faster, because the image is already there.',
  };
  const init = at.containers.find(item => item.init && item.state === 'Running' && !item.ready);
  if (init) return {
    id: 'init', title: `The init container ${init.name} is still running`, evidence: `${init.name}  State: Running`,
    means: 'Init containers run first, one after the other. The app only starts when all of them are finished, and this one is not. Often it waits for something else, such as a database.',
    fix: `Read its logs to see what it waits for. If that never comes, repair it there, or correct the name or address in ${template(at)}.`,
    commands: [`kubectl ${place(at)}logs ${at.name} -c ${init.name}`], lesson: 'm04-l02', practice: { lab: 'm04' },
    picture: picture([component('init', init.name, 'Still running', 'warning'), pod('pod', at.name, 'Waits to start', 'idle')], blocked('init', 'pod', 'not finished')),
    caption: 'The app waits until the init container is done.',
  };
}

export type Answer =
  | { kind: 'empty' }
  /** `next` is the command to run, when the text already names the Pod. */
  | { kind: 'not-describe'; hint: string; next?: string }
  | { kind: 'healthy'; pod: Description; restarts: number }
  | { kind: 'finished'; pod: Description }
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
  const finding = wholePod(at) ?? scheduling(at) ?? at.containers.filter(item => !item.ready && !(item.init && item.reason === 'Completed')).map(item => container(at, item)).find(Boolean) ?? preparing(at) ?? mount(at);
  if (finding) return { kind: 'found', pod: at, finding };
  if (at.status === 'Succeeded') return { kind: 'finished', pod: at };
  if (at.status === 'Running' && at.containers.filter(item => !item.init).every(item => item.ready)) return { kind: 'healthy', pod: at, restarts: Math.max(...at.containers.map(item => item.restarts)) };
  return { kind: 'unknown', pod: at, warning: at.events.filter(item => item.type === 'Warning').at(-1)?.message };
}
