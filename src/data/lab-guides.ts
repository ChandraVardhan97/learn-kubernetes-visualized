import type { Exercise, LabStep } from './lab-format';
import type { Frame, SceneEdge, SceneNode } from '../lib/scene-types';

export interface GuideStep {
  id: string;
  name: string;
  title: string;
  steps: (exercise: Exercise) => LabStep[];
  note?: string;
  /** Lines that the lab's own scripts and commands print, so people can tell they are on track. */
  look?: string;
  picture: Frame;
  caption: string;
  /** Present on the step that holds the answer. It stays closed until someone asks for it. */
  answer?: { hint: string; picture: Frame; caption: string };
}
export interface LabGuide { intro: string; steps: GuideStep[] }

type Focus = 'client' | 'service' | 'pods';

function serviceFrame(title: string, working: boolean, focus: Focus | undefined, client: string): Frame {
  const state = (part: Focus) => focus === part ? 'active' as const : 'idle' as const;
  const pod = (id: string): SceneNode => ({ id, label: 'web Pod', detail: 'Ready, app=m06', type: 'pod', state: state('pods') });
  const route = (to: string): SceneEdge => ({ from: 'service', to, state: working ? 'active' : 'blocked' });
  return {
    title,
    narration: '',
    nodes: [
      { id: 'client', label: 'Client Pod', detail: client, type: 'pod', state: state('client') },
      { id: 'service', label: 'Service m06', detail: `Looks for ${working ? 'app=m06' : 'app=no-match'}`, type: 'service', state: working ? state('service') : 'warning' },
      pod('web-1'),
      pod('web-2'),
    ],
    edges: [{ from: 'client', to: 'service', label: 'http://m06', state: 'active' }, route('web-1'), route('web-2')],
  };
}

const broken = serviceFrame('The Service has no backends', false, undefined, 'Request fails');
const fixed = serviceFrame('The Service has its Pods back', true, 'service', 'Ready to try again');

export const labGuides: Readonly<Record<string, LabGuide>> = {
  m06: {
    intro: 'The web Pods are healthy and DNS works, but every request fails. Find out why, and fix it without touching the Pods.',
    steps: [
      {
        id: 'start', name: 'Start', title: 'Break it on purpose', steps: exercise => exercise.setup,
        look: 'Starting state verified: the selector matches no ready endpoints and new HTTP fails.',
        picture: broken, caption: 'Everything is running, but the Service has lost its Pods.',
      },
      {
        id: 'pods', name: 'Pods', title: 'Check the Pods first', steps: exercise => [exercise.diagnose[0]],
        look: 'READY 1/1 and app=m06 on both Pods',
        picture: serviceFrame('Both Pods are ready', false, 'pods', 'Request fails'),
        caption: 'Both Pods are ready, and both are labelled app=m06. The Pods are not the problem.',
      },
      {
        id: 'service', name: 'Service', title: 'What is the Service looking for?', steps: exercise => [exercise.diagnose[1]],
        look: '{"app":"no-match"}',
        picture: serviceFrame('The selector matches nothing', false, 'service', 'Request fails'),
        caption: 'The Service wants app=no-match. No Pod has that label, so there is nowhere to send traffic.',
      },
      {
        id: 'request', name: 'Request', title: 'Send a request', steps: exercise => [exercise.diagnose[2]],
        look: 'HTTP_FAILED',
        picture: serviceFrame('The request stops at the Service', false, 'client', 'HTTP_FAILED'),
        caption: 'DNS finds the Service. The request gets that far and stops.',
      },
      {
        id: 'fix', name: 'Fix', title: 'Fix it', steps: exercise => [exercise.solution[0]],
        look: 'service/m06 patched',
        picture: broken, caption: 'The Service wants app=no-match. The Pods say app=m06. What would you change?',
        answer: {
          hint: 'Try it yourself first. Compare what the Service is looking for with the label on the Pods.',
          picture: fixed, caption: 'The selector now matches the label, so the Service has its two Pods back.',
        },
      },
      {
        id: 'verify', name: 'Verify', title: 'Check that it worked', steps: exercise => [...exercise.verify, ...exercise.cleanup],
        note: 'The change can take a moment to reach every node, so the script waits for it.',
        look: '<title>Welcome to nginx!</title>',
        picture: serviceFrame('The request reaches a Pod', true, 'client', 'Page loads'),
        caption: 'The page loads again. The Pods never changed. Only the Service did.',
      },
    ],
  },
};

/** A lab without its own page yet is still found on the full list. */
export const labHref = (id: string) => id in labGuides ? `/labs/${id}/` : `/labs/#${id}`;

/** The bundle wraps several commands in a strict subshell. On the page, show just the commands, one option per line. */
export function readableCommand(command: string): string {
  const body = command.match(/^\(\n  set -euo pipefail\n([\s\S]*)\n\)$/)?.[1].replace(/^  /gm, '') ?? command;
  return body.replaceAll(' -n kv-lab ', ' -n kv-lab \\\n  ');
}
