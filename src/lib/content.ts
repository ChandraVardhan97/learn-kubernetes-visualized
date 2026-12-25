import { getCollection, type CollectionEntry } from 'astro:content';
import { isCore } from '../data/modules';
export type Lesson = CollectionEntry<'lessons'>;
export const getLessons = async () => (await getCollection('lessons')).sort((a,b)=>a.data.module.localeCompare(b.data.module)||a.data.order-b.data.order);
/** The 60 lessons of the course, without "Going further". */
export const isCoreLesson = (lesson:Lesson) => isCore(lesson.data.level);
export const lessonHref = (lesson:Lesson) => `/learn/${lesson.data.level}/${lesson.id.split('/').pop()}/`;
