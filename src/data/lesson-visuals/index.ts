import type { VisualStories } from '../../lib/lesson-visual-types';
import { foundations } from './foundations';
import { intermediate } from './intermediate';
import { advanced } from './advanced';
import { further } from './further';

export const stories: VisualStories = { ...foundations, ...intermediate, ...advanced, ...further };

export function getVisualStory(id: string) {
  return stories[id];
}
