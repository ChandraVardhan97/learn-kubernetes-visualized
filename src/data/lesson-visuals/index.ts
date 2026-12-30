import type { VisualStories } from '../../lib/lesson-visual-types';
import { foundations } from './foundations';
import { intermediate } from './intermediate';
import { advanced } from './advanced';
import { further } from './further';
import { inference } from './inference';

export const stories: VisualStories = { ...foundations, ...intermediate, ...advanced, ...further, ...inference };

export function getVisualStory(id: string) {
  return stories[id];
}
