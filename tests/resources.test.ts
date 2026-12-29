import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseAllDocuments } from 'yaml';
import { resourceGroups } from '../src/data/resources';

const items = resourceGroups.flatMap(group => group.items);
const lessons = readdirSync('src/content/lessons', { recursive: true, encoding: 'utf8' })
  .flatMap(path => path.match(/(m\d+-l\d+)\.mdx$/)?.[1] ?? []);

it('lists every kind once and links lessons that exist', () => {
  expect(new Set(items.map(item => item.id)).size).toBe(items.length);
  for (const item of items) for (const id of item.lessons) expect(lessons, item.kind).toContain(id);
});

it('has an example of the right kind for every resource you can write', () => {
  for (const item of items) {
    const file = `src/data/manifests/${item.id}.yaml`;
    if (!existsSync(file)) { expect(item.madeBy, item.kind).toBeTruthy(); continue; }
    const documents = parseAllDocuments(readFileSync(file, 'utf8'));
    for (const document of documents) expect(document.errors, item.kind).toEqual([]);
    expect(documents.map(document => document.toJS().kind), item.kind).toContain(item.kind);
  }
  for (const file of readdirSync('src/data/manifests')) expect(items.map(item => `${item.id}.yaml`)).toContain(file);
});
