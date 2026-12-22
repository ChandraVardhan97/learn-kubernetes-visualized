import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { labGuides, readableCommand } from '../src/data/lab-guides';
import { labs } from '../src/data/labs';
import { nodeText, pictureLayout, wrapText } from '../src/lib/picture-layout';
import type { Frame, Scene } from '../src/lib/scene-types';

const root = 'src/content/scenes';
const scenes = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter(file => file.endsWith('.json'))
  .flatMap(file => JSON.parse(readFileSync(join(root, file), 'utf8')) as Scene[]);
const cases: [string, Frame[]][] = [
  ...scenes.flatMap(scene => [
    [scene.id, scene.frames] as [string, Frame[]],
    ...(scene.variants ?? []).map(variant => [`${scene.id}/${variant.id}`, variant.frames] as [string, Frame[]]),
  ]),
  ...Object.entries(labGuides).flatMap(([id, guide]) => guide.steps.map(step => [`${id}/${step.id}`, [step.picture]] as [string, Frame[]])),
];

describe('cluster pictures', () => {
  it('gives every object in every visual its own space on wide and narrow screens', () => {
    const problems: string[] = [];
    for (const [id, frames] of cases) for (const direction of ['across', 'down'] as const) {
      const layout = pictureLayout(frames, direction);
      const places = [...layout.nodes.values()];
      const expected = new Set(frames.flatMap(frame => frame.nodes.map(node => node.id)));
      if (places.length !== expected.size) problems.push(`${id} ${direction}: missing object`);
      const together = (a: string, b: string) => frames.some(frame => [a, b].every(id => frame.nodes.some(node => node.id === id)));
      places.forEach((a, index) => {
        if (a.x < 0 || a.y < 0 || a.x + a.width > layout.width || a.y + a.height > layout.height) problems.push(`${id} ${direction}: ${a.id} is outside`);
        for (const b of places.slice(index + 1)) {
          if (together(a.id, b.id) && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) problems.push(`${id} ${direction}: ${a.id} covers ${b.id}`);
        }
      });
      for (const frame of frames) for (const node of frame.nodes) {
        const place = layout.nodes.get(node.id)!;
        const text = nodeText(node, place.width);
        if (text.label.length * 21 + text.detail.length * 18 > place.height - 10) problems.push(`${id} ${direction}: text overflows ${node.id}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('keeps every word when it wraps a label', () => {
    expect(wrapText('catalog.test.svc.cluster.local answers now', 20).join('').replaceAll(' ', '')).toBe('catalog.test.svc.cluster.localanswersnow');
  });
});

describe('step-by-step labs', () => {
  it('shows every command from the exercise', () => {
    for (const [id, guide] of Object.entries(labGuides)) {
      const exercise = labs.find(lab => lab.id === id)!.exercises[0];
      const shown = guide.steps.flatMap(step => step.steps(exercise)).map(step => step.command).filter(Boolean);
      const written = [...exercise.setup, ...exercise.diagnose, ...exercise.solution, ...exercise.verify, ...exercise.cleanup].map(step => step.command).filter(Boolean);
      expect(shown).toEqual(written);
    }
  });

  it('removes only the script wrapper and adds line breaks that Bash ignores', () => {
    const command = "(\n  set -euo pipefail\n  kubectl --context kind-kv-lab -n kv-lab get pods\n  echo done\n)";
    expect(readableCommand(command)).toBe('kubectl --context kind-kv-lab -n kv-lab \\\n  get pods\necho done');
  });
});
