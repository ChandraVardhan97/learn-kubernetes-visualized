import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { labGuides, labPages, readableCommand } from '../src/data/lab-guides';
import { drawEdges, nodeText, stepLayout, wrapText } from '../src/lib/picture-layout';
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
  ...Object.entries(labGuides).flatMap(([id, guide]) => guide.steps.flatMap(step => [step.picture, ...(step.answer ? [step.answer.picture] : [])].map(frame => [`${id}/${step.id}`, [frame]] as [string, Frame[]]))),
];

describe('cluster pictures', () => {
  it('keeps every shape and label readable in every visual, on wide and narrow screens', () => {
    const problems: string[] = [];
    for (const [id, frames] of cases) for (const direction of ['across', 'down'] as const) frames.forEach((frame, step) => {
      const where = `${id} step ${step + 1} ${direction}`;
      const layout = stepLayout(frames, step, direction);
      const places = frame.nodes.map(node => layout.nodes.get(node.id)!);
      frame.nodes.forEach((node, index) => {
        const place = places[index];
        const text = nodeText(node, place.width);
        if (text.label.length * 21 + text.detail.length * 18 > place.height - 10) problems.push(`${where}: text overflows ${node.id}`);
        if (place.x < 0 || place.y < 0 || place.x + place.width > layout.width || place.y + place.height > layout.height) problems.push(`${where}: ${node.id} is outside`);
      });
      const labels = drawEdges(frame, layout).flatMap(edge => edge.label ?? []);
      const boxes = [...places, ...labels];
      boxes.forEach((a, index) => {
        for (const b of boxes.slice(index + 1)) {
          if (a.x < b.x + b.width - 3 && b.x < a.x + a.width - 3 && a.y < b.y + b.height - 3 && b.y < a.y + a.height - 3) problems.push(`${where}: overlap`);
        }
      });
    });
    expect(problems).toEqual([]);
  });

  it('keeps every word when it wraps a label', () => {
    expect(wrapText('catalog.test.svc.cluster.local answers now', 20).join('').replaceAll(' ', '')).toBe('catalog.test.svc.cluster.localanswersnow');
  });
});

describe('step-by-step labs', () => {
  it('has a page for every exercise, showing every command once and in order', () => {
    for (const { id, exercise, guide } of labPages) {
      expect(guide, id).toBeDefined();
      const shown = guide.steps.flatMap(step => step.steps(exercise)).map(step => step.command).filter(Boolean);
      const written = [...exercise.setup, ...exercise.diagnose, ...exercise.solution, ...exercise.verify, ...exercise.cleanup].map(step => step.command).filter(Boolean);
      expect(shown, id).toEqual(written);
      expect(new Set(guide.steps.map(step => step.id)).size, id).toBe(guide.steps.length);
    }
  });

  it('hides the answer in every challenge', () => {
    for (const { id, exercise, guide } of labPages) {
      const answers = guide.steps.filter(step => step.answer).length;
      if (exercise.kind === 'challenge') expect(answers, id).toBeGreaterThan(0);
      else expect(answers, id).toBe(0);
    }
  });

  it('never unwraps commands that could close or change the reader’s shell', () => {
    for (const { exercise } of labPages) for (const { command } of [...exercise.setup, ...exercise.diagnose, ...exercise.solution, ...exercise.verify]) {
      if (command?.startsWith('(') && /\bexit\b|=\$\(|^\s*(test|for|if|\[)/m.test(command)) expect(readableCommand(command)).toBe(command);
    }
  });

  it('removes only the script wrapper and adds line breaks that Bash ignores', () => {
    const command = "(\n  set -euo pipefail\n  kubectl --context kind-kv-lab -n kv-lab get pods\n  bash verify.sh\n)";
    expect(readableCommand(command)).toBe('kubectl --context kind-kv-lab -n kv-lab \\\n  get pods\nbash verify.sh');
  });
});
