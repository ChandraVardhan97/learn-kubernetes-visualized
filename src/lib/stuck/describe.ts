/** Reads the parts of `kubectl describe pod` that explain why a Pod is stuck. Everything else is ignored. */
export interface Container { name: string; init: boolean; image: string; state: string; reason: string; exitCode?: number; lastReason: string; message: string; ready: boolean; restarts: number; memoryLimit?: string; readiness?: string }
export interface PodEvent { type: string; reason: string; message: string }
export interface Description {
  name: string; namespace: string; status: string; node?: string; owner?: string; selectors?: string;
  /** Set for the Pod as a whole, for example when it was evicted. */
  reason?: string; message?: string;
  /** The Ready condition. It can be False while every container is ready. */
  ready?: boolean; containersReady?: boolean; gates: { name: string; value: string }[]; grace?: string;
  containers: Container[]; claims: string[]; events: PodEvent[];
  /** How many Pods the text holds. Only the first is read. */
  pods: number;
}

const indent = (line: string) => line.length - line.trimStart().length;
const field = (line: string) => line.match(/^\s*([A-Z][\w ()/-]*?):\s*(.*)$/);

/** The lines under a top-level heading such as "Containers:". */
function section(lines: string[], heading: string): string[] {
  const start = lines.findIndex(line => line.startsWith(`${heading}:`));
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && line && !/^\s/.test(line));
  return lines.slice(start + 1, end < 0 ? undefined : end).filter(line => line.trim());
}

function readContainers(lines: string[], init: boolean): Container[] {
  if (!lines.length) return [];
  const base = indent(lines[0]);
  const found: Container[] = [];
  let group = '';
  for (const line of lines) {
    if (indent(line) === base) {
      found.push({ name: line.trim().replace(/:$/, ''), init, image: '', state: '', reason: '', lastReason: '', message: '', ready: false, restarts: 0 });
      group = '';
      continue;
    }
    const container = found.at(-1)!;
    const [, key, value] = field(line) ?? (/^\s+memory:/.test(line) ? [line, 'Memory', line.split(':')[1].trim()] : []);
    if (!key) continue;
    if (indent(line) === base + 2) {
      group = key;
      if (key === 'Image') container.image = value;
      else if (key === 'State') container.state = value;
      else if (key === 'Ready') container.ready = value === 'True';
      else if (key === 'Restart Count') container.restarts = Number(value) || 0;
      else if (key === 'Readiness') container.readiness = value;
    } else if (key === 'Reason' && group === 'State') container.reason = value;
    else if (key === 'Reason' && group === 'Last State') container.lastReason = value;
    else if (key === 'Message' && /State$/.test(group)) container.message ||= value;
    // The current state comes first. It wins when both have a code.
    else if (key === 'Exit Code') container.exitCode ??= Number(value);
    else if (key === 'Memory' && group === 'Limits') container.memoryLimit = value;
  }
  return found;
}

export function parseDescription(text: string): Description | undefined {
  const all = text.replace(/\r/g, '').split('\n').map(line => line.replace(/\t/g, '    ').trimEnd());
  const starts = all.flatMap((line, index) => /^\s*Name:\s+\S/.test(line) && all.slice(index + 1, index + 3).some(next => /^\s*Namespace:/.test(next)) ? [index] : []);
  if (!starts.length) return;
  // Text copied from a chat or an issue is often indented as a whole.
  const shift = indent(all[starts[0]]);
  const lines = all.slice(starts[0], starts[1]).map(line => line.slice(Math.min(shift, indent(line))));
  const top = (key: string) => lines.find(line => line.startsWith(`${key}:`))?.slice(key.length + 1).trim();
  const known = (key: string) => { const value = top(key); return value && value !== '<none>' ? value : undefined; };
  const containers = [...readContainers(section(lines, 'Init Containers'), true), ...readContainers(section(lines, 'Containers'), false)];
  if (!containers.length) return;
  const conditions = section(lines, 'Conditions').flatMap(line => { const found = line.match(/^\s*(\S+)\s+(True|False|Unknown)\s*$/); return found ? [{ type: found[1], value: found[2] }] : []; });
  const condition = (type: string) => { const value = conditions.find(item => item.type === type)?.value; return value === undefined ? undefined : value === 'True'; };
  return {
    name: top('Name')!, namespace: top('Namespace')!, status: top('Status') ?? '', node: known('Node'), owner: known('Controlled By'), selectors: known('Node-Selectors'),
    reason: known('Reason'), message: known('Message'), ready: condition('Ready'), containersReady: condition('ContainersReady'), grace: known('Termination Grace Period'),
    gates: section(lines, 'Readiness Gates').flatMap(line => { const found = line.match(/^\s*(\S+)\s+(True|False|Unknown|<none>)\s*$/); return found ? [{ name: found[1], value: found[2] }] : []; }),
    containers, claims: section(lines, 'Volumes').flatMap(line => line.match(/ClaimName:\s*(\S+)/)?.[1] ?? []),
    events: section(lines, 'Events').flatMap(line => {
      const parts = line.match(/^\s*(Normal|Warning)\s+(\w+)\s+(.+?)\s{2,}(\S+(?:, \S+)?)\s{2,}(.*)$/) ?? line.match(/^\s*(Normal|Warning)\s+(\w+)\s+(\S+(?: \(x\d+ over \S+\))?)\s+(\S+)\s+(.*)$/);
      return parts ? [{ type: parts[1], reason: parts[2], message: parts[5].replace(/^spec\.\w+\{[^}]*\}:\s*/, '') }] : [];
    }),
    pods: starts.length,
  };
}

export interface Refusal { nodes: number; reason: string }
/** "0/3 nodes are available: 1 node(s) had untolerated taint(s), 2 Insufficient cpu." */
export function readRefusals(message: string): { total: number; refusals: Refusal[]; other: string } {
  const [, total = '0', rest = ''] = message.match(/0\/(\d+) nodes are available:\s*(.*)$/) ?? [];
  const reasons = rest.split(/\.\s*(?:preemption:|no new claims|not found|$)/)[0].replace(/\.$/, '');
  const refusals = [...reasons.matchAll(/(?:^|, )(\d+) (.+?)(?=, \d+ |$)/g)].map(([, nodes, reason]) => ({ nodes: Number(nodes), reason }));
  return { total: Number(total), refusals, other: refusals.length ? '' : reasons };
}
