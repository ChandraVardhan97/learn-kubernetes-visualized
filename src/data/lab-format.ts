export type LabStep = { text: string; command?: string };

/** One thing that must be true when the lab is done. check.sh runs the command and shows the hint when it fails. */
export type LabCheck = { text: string; command: string; hint: string };

export type Exercise = {
  id: string;
  title: string;
  kind?: 'challenge';
  objective: string;
  requirements: string[];
  initial: string;
  expected: string[];
  setup: LabStep[];
  diagnose: LabStep[];
  solution: LabStep[];
  verify: LabStep[];
  /** Broken labs list what to check. Guided ones are checked with their own verify steps. */
  checks?: LabCheck[];
  cleanup: LabStep[];
  sources: { title: string; url: string }[];
};

export type Lab = {
  id: string;
  moduleId: string;
  files: readonly string[];
  exercises: Exercise[];
  /** These labs run a model server in Docker, and leave the practice cluster alone. */
  dockerOnly?: true;
  /** The model servers of this lab are simulated, so it needs far less memory and disk. */
  simulator?: true;
};

export const kubectl = 'kubectl --context kind-kv-lab -n kv-lab';
export const cluster = 'kubectl --context kind-kv-lab';
export function step(text: string, command?: string): LabStep {
  if (!command?.includes('\n')) return { text, command };
  // This block behaves the same when pasted into an interactive shell or run by the verifier.
  const body = command.split('\n').map(line => '  ' + line).join('\n');
  return { text, command: '(\n  set -euo pipefail\n' + body + '\n)' };
}
export const start = step('Check that you are talking to the practice cluster, and create the namespace for the labs if it is not there yet.', "bash -c 'source ./_common.sh'");
export const cleanup = [step('Remove everything this lab has created.', 'bash cleanup.sh')];
export const docs = (title: string, path: string) => ({ title, url: `https://kubernetes.io/docs/${path}/` });

export const labRequirements = [
  'Use the dedicated kind-kv-lab context and the kv-lab namespace. Keep using the terminal where you set up the cluster.',
  'Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.',
];

export const dockerRequirements = [
  'Docker with at least 4 GB of memory, better 6 GB, and about 12 GB of free disk space. You need no cluster and no graphics card.',
  'Extract the lab bundle and change into the exercise directory. Keep its files together and run the snippets in Bash.',
];
export const simulatorRequirements = [
  'Docker with about 1 GB of free memory and 1 GB of free disk space. You need no cluster and no graphics card.',
  dockerRequirements[1],
];
export const requirementsOf = (lab: Pick<Lab, 'dockerOnly' | 'simulator'>) => lab.simulator ? simulatorRequirements : lab.dockerOnly ? dockerRequirements : labRequirements;

export function shell(text: string, command: string): LabStep {
  return step(text, command.replaceAll('@k ', kubectl + ' ').replaceAll('@cluster ', cluster + ' '));
}

export function check(text: string, command: string, hint: string): LabCheck {
  return { text, hint, command: command.replaceAll('@k ', kubectl + ' ').replaceAll('@cluster ', cluster + ' ') };
}
export const answers = (client: string, url: string) => check('Requests get an answer', waitForHttp(client, url, 'HTTP_OK').replace('seq 1 30', 'seq 1 8'), 'Follow the request: the name, the Service, its endpoints, then the port on the Pod.');
export const readyPods = (deployment: string, count: number) => check('The web Pods are ready', `test "$(@k get deployment ${deployment} -o jsonpath='{.status.readyReplicas}')" = ${count}`, 'The Pods were healthy at the start. Clean up, start again, and leave them alone.');

export function waitForHttp(client: string, url: string, expected: 'HTTP_OK' | 'HTTP_FAILED'): string {
  return [
    'result=',
    'for attempt in $(seq 1 30); do',
    '  result=$(@k exec ' + client + " -- sh -c 'if wget -qO- -T 2 " + url + " >/dev/null 2>&1; then echo HTTP_OK; else echo HTTP_FAILED; fi') || exit 1",
    '  [ "$result" = ' + expected + ' ] && break',
    '  sleep 1',
    'done',
    'printf "%s\\n" "$result"',
    'test "$result" = ' + expected,
  ].join('\n');
}
