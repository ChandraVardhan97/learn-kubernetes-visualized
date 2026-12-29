import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { exams } from '../src/data/exams';

const lessons = readdirSync('src/content/lessons', { recursive: true, encoding: 'utf8' })
  .flatMap(path => path.match(/(m\d+-l\d+)\.mdx$/)?.[1] ?? []);

it('adds the domains of every exam up to 100 percent', () => {
  for (const exam of exams) expect(exam.domains.reduce((sum, domain) => sum + domain.weight, 0), exam.name).toBe(100);
});

it('points every topic at lessons that exist, or says what is missing', () => {
  for (const exam of exams) for (const domain of exam.domains) for (const topic of domain.topics) {
    expect(topic.lessons.length > 0 || !!topic.missing, `${exam.name}: ${topic.text}`).toBe(true);
    for (const id of topic.lessons) expect(lessons, `${exam.name}: ${topic.text}`).toContain(id);
  }
});
